"""Consolidating the portfolio: from the stored facts to the stored reads.

One run reads the market and the trades, recalculates everything from the
first trade, and replaces the consolidated tables in a single transaction,
stamped with how long it took. The API only ever reads those tables.
"""

import time
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

import pandas as pd

from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.modules.market_data.domain.observations import CashDistribution, Split
from portfolio_engine.modules.market_data.service.read_service import (
    MarketDataReadService,
    MarketFacts,
)
from portfolio_engine.modules.portfolio.domain.portfolio import (
    CorporateEvent,
    Dividend,
    Portfolio,
    Trade,
    calculate,
)

PORTFOLIO_SCOPE = 'portfolio'
CATEGORY_SCOPE = 'category'


@dataclass(frozen=True)
class ConsolidationResult:
    trades: int
    duration_ms: float


def held_on(trades: Iterable[Trade], splits: Iterable[Split], asset_id: int, day: date) -> float:
    """The shares of `asset_id` held at the end of `day`, each trade carried
    through the splits between it and that day."""
    held = 0.0
    for trade in trades:
        if trade.asset_id != asset_id or trade.day > day:
            continue
        factor = 1.0
        for split in splits:
            if split.asset_id == asset_id and trade.day < split.date <= day:
                factor *= split.factor
        held += trade.quantity * factor
    return held


def received_dividends(
    trades: list[Trade],
    splits: list[Split],
    distributions: list[CashDistribution],
    usd_brl: pd.DataFrame,
    foreign: set[int],
    as_of: date,
) -> list[Dividend]:
    """What each distribution paid this portfolio, on its payment date."""
    rates = usd_brl.set_index('date')['usd_brl']
    dividends = []
    for item in distributions:
        paid_on = item.payment_date or item.last_day_before
        if paid_on > as_of:
            continue
        held = held_on(trades, splits, item.asset_id, item.last_day_before)
        if held <= 0:
            continue
        amount = held * item.value_per_share
        rate = float(rates[rates.index <= pd.Timestamp(paid_on)].iloc[-1])
        dividends.append(
            Dividend(
                asset_id=item.asset_id,
                day=paid_on,
                amount=amount * rate if item.asset_id in foreign else amount,
                amount_usd=amount if item.asset_id in foreign else amount / rate,
            )
        )
    return dividends


def build_portfolio(facts: MarketFacts, trades: list[Trade], as_of: date) -> Portfolio:
    # The stored closes are restated for every split known, and the
    # calculation applies only those up to `as_of`: a split after it is undone
    # in the prices, so a past day is worth what it was then.
    quotes = {}
    for asset_id, frame in facts.quotes.items():
        frame = frame[['date', 'close']].copy()
        for split in facts.splits:
            if split.asset_id == asset_id and split.date > as_of:
                before = frame['date'] < pd.Timestamp(split.date)
                frame.loc[before, 'close'] *= split.factor
        quotes[asset_id] = frame
    return Portfolio(
        assets=facts.assets,
        trades=trades,
        quotes=quotes,
        usd_brl=facts.usd_brl,
        indexes=facts.indexes,
        dividends=received_dividends(
            trades,
            facts.splits,
            facts.distributions,
            facts.usd_brl,
            {asset.id for asset in facts.assets.values() if asset.is_foreign},
            as_of,
        ),
        events=[
            CorporateEvent(
                asset_id=split.asset_id,
                day=split.date,
                type=split.type,
                factor=Decimal(str(split.factor)),
            )
            for split in facts.splits
        ],  # fmt: skip
    )


class ConsolidationService:
    def __init__(self, uow: UnitOfWork, market: MarketDataReadService, *, today: date) -> None:
        self.uow = uow
        self.market = market
        self.today = today

    def consolidate(self) -> ConsolidationResult:
        started = time.perf_counter()
        facts = self.market.facts()
        with self.uow as uow:
            trades = uow.trades.list()
            result = calculate(build_portfolio(facts, trades, self.today), self.today)
            series = {(PORTFOLIO_SCOPE, ''): result.daily}
            series |= {(CATEGORY_SCOPE, name): frame for name, frame in result.categories.items()}
            uow.consolidated.replace(positions=result.positions, series=series)
            duration_ms = (time.perf_counter() - started) * 1000
            uow.consolidated.stamp(as_of=self.today, trades=len(trades), duration_ms=duration_ms)
            uow.commit()
        return ConsolidationResult(trades=len(trades), duration_ms=duration_ms)

    def last(self) -> dict | None:
        """When the last consolidation ran, up to what day, and how long it took."""
        with self.uow as uow:
            stamp = uow.consolidated.last_stamp()
        return dict(stamp) if stamp else None

    def is_current(self) -> bool:
        """Whether the last consolidation covers today."""
        with self.uow as uow:
            stamp = uow.consolidated.last_stamp()
        return stamp is not None and stamp['as_of'] == self.today.isoformat()
