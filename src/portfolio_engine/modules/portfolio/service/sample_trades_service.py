"""A made-up investor over the real market: the portfolio a new database starts with.

The prices are real (each trade is at the session's close, as traded, before
any later split); the decisions are invented, from a seed, so every new
database gets the same trades. A starting portfolio of every listed asset, then
a contribution on the first session of each month, growing over the years,
split among a few assets. Some months nothing goes in, some months a lot more. Every few months a rebalance sells a fifth of one
asset and puts the money in another the same day. Two fixed income notes.
"""

from datetime import date

import numpy as np
import pandas as pd

from portfolio_engine.core.constants import ASSET_TYPE
from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.modules.market_data.service.read_service import MarketDataReadService
from portfolio_engine.modules.portfolio.domain.portfolio import Trade
from portfolio_engine.modules.portfolio.service.trade_service import (
    DOMESTIC_BROKER,
    FOREIGN_BROKER,
)

FEES = {DOMESTIC_BROKER: 4.90, FOREIGN_BROKER: 0.0}
#: The first month's purchase of each listed asset, in reais.
STARTING_POSITION = 5000
#: The monthly contribution: the first one, and what it grows each month.
FIRST_CONTRIBUTION, MONTHLY_RAISE = 8000, 120
#: How often a month goes without a contribution, and how often it doubles or so.
SKIPPED_MONTHS, BIGGER_MONTHS = 0.15, 0.15
ASSETS_PER_CONTRIBUTION = 3
MONTHS_BETWEEN_REBALANCES = 5
FIXED_INCOME = {16: (date(2022, 1, 4), 50_000.0), 17: (date(2023, 7, 3), 30_000.0)}


class SampleTradesService:
    def __init__(self, uow: UnitOfWork, market: MarketDataReadService, *, seed: int = 7) -> None:
        self.uow = uow
        self.market = market
        self.seed = seed

    def seed_if_empty(self) -> int:
        """Writes the sample trades into an empty portfolio. Returns how many."""
        with self.uow as uow:
            if uow.trades.count():
                return 0
        facts = self.market.facts()
        rng = np.random.default_rng(self.seed)
        rates = facts.usd_brl.set_index('date')['usd_brl']
        trades: list[Trade] = []

        def add(asset_id: int, day: pd.Timestamp, quantity: float, price: float, foreign: bool):
            rate = float(rates[rates.index <= day].iloc[-1])
            broker = FOREIGN_BROKER if foreign else DOMESTIC_BROKER
            trades.append(
                Trade(
                    id=len(trades) + 1,
                    asset_id=asset_id,
                    broker_id=broker,
                    day=day.date(),
                    quantity=quantity,
                    price=round(price * rate if foreign else price, 6),
                    price_usd=round(price if foreign else price / rate, 6),
                    fees=FEES[broker],
                )
            )

        listed = [a for a in facts.assets.values() if a.quote_source]
        held = {asset.id: 0.0 for asset in listed}
        pending_splits = sorted(
            (s for s in facts.splits if s.asset_id in held), key=lambda s: s.date
        )

        def price(asset, day: pd.Timestamp) -> float | None:
            """The asset's last close as traded on or before `day`, in its currency."""
            frame = facts.quotes.get(asset.id)
            if frame is None:
                return None
            before = frame[frame['date'] <= day]
            return float(before['raw_close'].iloc[-1]) if len(before) else None

        def trade(asset, day: pd.Timestamp, amount_brl: float) -> float:
            """Buys (or, negative, sells) about `amount_brl` of `asset`. Returns
            what it came to in reais."""
            close = price(asset, day)
            if close is None:
                return 0.0
            rate = float(rates[rates.index <= day].iloc[-1]) if asset.is_foreign else 1.0
            quantity = amount_brl / (close * rate)
            if asset.type_id == ASSET_TYPE.CRIPTO:
                quantity = round(quantity, 6)
            else:
                quantity = float(int(quantity))  # whole shares, toward zero
            quantity = max(quantity, -held[asset.id])
            if quantity == 0:
                return 0.0
            add(asset.id, day, quantity, close, asset.is_foreign)
            held[asset.id] += quantity
            return quantity * close * rate

        # B3's calendar: the first session of each month.
        sessions = facts.quotes[next(a.id for a in listed if not a.is_foreign)]['date']
        first_sessions = sessions.groupby(sessions.dt.to_period('M')).min().tolist()
        for month, day in enumerate(first_sessions):
            while pending_splits and pd.Timestamp(pending_splits[0].date) <= day:
                split = pending_splits.pop(0)
                held[split.asset_id] *= split.factor
            if month == 0:
                for asset in listed:
                    trade(asset, day, STARTING_POSITION)
                continue
            draw = rng.uniform()
            if draw < SKIPPED_MONTHS:
                factor = 0.0
            elif draw < SKIPPED_MONTHS + BIGGER_MONTHS:
                factor = rng.uniform(1.5, 2.5)
            else:
                factor = rng.uniform(0.7, 1.3)
            contribution = (FIRST_CONTRIBUTION + MONTHLY_RAISE * month) * factor
            picks = rng.choice(len(listed), ASSETS_PER_CONTRIBUTION, replace=False)
            for index in picks if contribution else []:
                trade(listed[index], day, contribution / ASSETS_PER_CONTRIBUTION)
            if month % MONTHS_BETWEEN_REBALANCES == 0:
                owned = [a for a in listed if held[a.id] > 0]
                sold, bought = rng.choice(len(owned), 2, replace=False)
                close = price(owned[sold], day)
                rate = float(rates[rates.index <= day].iloc[-1]) if owned[sold].is_foreign else 1.0
                proceeds = -trade(owned[sold], day, -held[owned[sold].id] / 5 * close * rate)
                trade(owned[bought], day, proceeds)

        for asset_id, (day, amount) in FIXED_INCOME.items():
            add(asset_id, pd.Timestamp(day), amount / 1000, 1000.0, foreign=False)

        trades.sort(key=lambda trade: (trade.day, trade.asset_id))
        trades = [
            Trade(**{**trade.__dict__, 'id': number})
            for number, trade in enumerate(trades, start=1)
        ]
        with self.uow as uow:
            uow.trades.add_many(trades)
            uow.commit()
        return len(trades)
