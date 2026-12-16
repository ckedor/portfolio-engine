"""A made-up investor over the real market: the portfolio a new database starts with.

The prices are real (each trade is at the session's close, as traded, before
any later split); the decisions are invented, from a seed, so every new
database gets the same trades. Roughly a buy a month in each listed asset,
now and then a sale of a fifth of it, and two fixed income notes.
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

#: How much a typical buy puts in, in reais.
BUY_AMOUNT = {
    ASSET_TYPE.STOCK: 2500,
    ASSET_TYPE.FII: 2000,
    ASSET_TYPE.ETF: 2500,
    ASSET_TYPE.CRIPTO: 1500,
}
FEES = {DOMESTIC_BROKER: 4.90, FOREIGN_BROKER: 0.0}
SESSIONS_BETWEEN_BUYS = 21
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

        for offset, asset in enumerate(a for a in facts.assets.values() if a.quote_source):
            quotes = facts.quotes.get(asset.id)
            if quotes is None or quotes.empty:
                continue
            splits = sorted(
                (s for s in facts.splits if s.asset_id == asset.id), key=lambda s: s.date
            )
            whole = asset.type_id != ASSET_TYPE.CRIPTO
            held = 0.0
            for number, row in enumerate(quotes.iloc[offset::SESSIONS_BETWEEN_BUYS].itertuples()):
                while splits and pd.Timestamp(splits[0].date) <= row.date:
                    held *= splits.pop(0).factor
                rate = float(rates[rates.index <= row.date].iloc[-1]) if asset.is_foreign else 1.0
                price_brl = row.raw_close * rate
                sells = held > 0 and (number + offset) % 6 == 5
                if sells:
                    quantity = -held / 5
                else:
                    quantity = BUY_AMOUNT[asset.type_id] * rng.uniform(0.5, 1.5) / price_brl
                quantity = float(round(quantity) if whole else round(quantity, 6))
                if quantity == 0:
                    continue
                add(asset.id, row.date, quantity, float(row.raw_close), asset.is_foreign)
                held += quantity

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
