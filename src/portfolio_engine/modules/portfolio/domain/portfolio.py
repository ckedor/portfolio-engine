"""The whole calculation of a portfolio, from its facts: the full recalculation.

`calculate` reads every trade, price, dividend and event and rebuilds
everything from the first day: the daily position of each asset, and the value
and return of the portfolio and of each category. It keeps nothing between
calls, so a single edited trade costs as much as the first run.
"""

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from types import SimpleNamespace

import pandas as pd

from portfolio_engine.core.constants import ASSET_FIXED_INCOME_TYPE
from portfolio_engine.modules.market_data.domain.assets import Asset
from portfolio_engine.modules.portfolio.domain.fixed_income import calculate_fixed_income_prices
from portfolio_engine.modules.portfolio.domain.positions import (
    build_transactions_df,
    consolidate_positions,
)
from portfolio_engine.modules.portfolio.domain.returns import calculate_portfolio_daily_returns


@dataclass(frozen=True, kw_only=True)
class Trade:
    """A positive quantity buys, a negative one sells. `price` is in BRL."""

    id: int
    asset_id: int
    broker_id: int
    day: date
    quantity: float
    price: float
    price_usd: float
    fees: float = 0.0


@dataclass(frozen=True, kw_only=True)
class Dividend:
    asset_id: int
    day: date
    amount: float
    amount_usd: float


@dataclass(frozen=True, kw_only=True)
class CorporateEvent:
    """A split, reverse split or bonus, from the day it applies.

    The factor multiplies the quantity held before that day.
    """

    asset_id: int
    day: date
    type: str
    factor: Decimal


@dataclass(kw_only=True)
class Portfolio:
    assets: dict[int, Asset]
    trades: list[Trade]
    #: Close prices by asset, in the asset's currency: columns date, close.
    quotes: dict[int, pd.DataFrame]
    #: Columns date, usd_brl, brl_usd.
    usd_brl: pd.DataFrame
    #: Daily variation in % of each index (CDI...): columns date, close.
    indexes: dict[str, pd.DataFrame] = field(default_factory=dict)
    dividends: list[Dividend] = field(default_factory=list)
    events: list[CorporateEvent] = field(default_factory=list)


@dataclass(frozen=True, kw_only=True)
class Result:
    #: The daily position of each asset, by asset id.
    positions: dict[int, pd.DataFrame]
    #: One row per day of the whole portfolio: date, value, daily_return, acc_return.
    daily: pd.DataFrame
    #: The same for the assets of each category.
    categories: dict[str, pd.DataFrame]


def calculate(portfolio: Portfolio, as_of: date) -> Result:
    trades = [trade for trade in portfolio.trades if trade.day <= as_of]
    if not trades:
        raise ValueError(f'No trades up to {as_of}')

    # --- The daily position of each asset
    positions: dict[int, pd.DataFrame] = {}
    for asset_id in sorted({trade.asset_id for trade in trades}):
        asset = portfolio.assets[asset_id]
        rows = [
            {
                'date': trade.day,
                'quantity': trade.quantity,
                'price': trade.price,
                'price_usd': trade.price_usd,
            }
            for trade in trades
            if trade.asset_id == asset_id
        ]
        dividends_df = pd.DataFrame(
            [
                {
                    'date': pd.Timestamp(dividend.day),
                    'amount': dividend.amount,
                    'amount_usd': dividend.amount_usd,
                }
                for dividend in portfolio.dividends
                if dividend.asset_id == asset_id and dividend.day <= as_of
            ],
            columns=['date', 'amount', 'amount_usd'],
        )
        if asset.fixed_income_type_id is None:
            prices = portfolio.quotes[asset_id]
            prices = prices[prices['date'] <= pd.Timestamp(as_of)].copy()
        else:
            transactions_df = build_transactions_df(rows)
            if asset.fixed_income_type_id == ASSET_FIXED_INCOME_TYPE.FIXED_RATE:
                # No index: only the rate yields.
                days = pd.date_range(transactions_df['date'].min(), as_of)
                index_df = pd.DataFrame({'date': days, 'close': 0.0})
            else:
                index_df = portfolio.indexes[asset.index]
            prices = calculate_fixed_income_prices(
                fixed_income_type_id=asset.fixed_income_type_id,
                fee=asset.fee,
                transactions_df=transactions_df,
                index_history_df=index_df,
                dividends_df=dividends_df,
                end_date=as_of,
            )
        prices['currency'] = int(asset.currency)
        positions[asset_id] = consolidate_positions(
            transaction_rows=rows,
            events=[
                SimpleNamespace(date=event.day, factor=event.factor)
                for event in portfolio.events
                if event.asset_id == asset_id and event.day <= as_of
            ],
            close_prices_df=prices,
            usd_brl_df=portfolio.usd_brl,
            dividends_df=dividends_df,
        )

    # --- The portfolio and each category: the assets' returns weighted by what
    # each one was worth
    by_category: dict[str, list[int]] = {}
    for asset_id in positions:
        by_category.setdefault(portfolio.assets[asset_id].category, []).append(asset_id)
    daily = _daily_series(positions)
    categories = {
        name: _daily_series({asset_id: positions[asset_id] for asset_id in asset_ids})
        for name, asset_ids in by_category.items()
    }

    return Result(positions=positions, daily=daily, categories=categories)


def _daily_series(positions: dict[int, pd.DataFrame]) -> pd.DataFrame:
    frame = calculate_portfolio_daily_returns(
        pd.concat(
            [df.assign(asset_id=asset_id) for asset_id, df in positions.items()],
            ignore_index=True,
        )
    )
    frame['weighted'] = (
        (frame['value'] / frame['net_value_day'].replace(0, pd.NA) * frame['asset_return'])
        .astype(float)
        .fillna(0.0)
    )
    daily = frame.groupby('date', as_index=False).agg(
        value=('value', 'sum'), daily_return=('weighted', 'sum')
    )
    daily['acc_return'] = (1 + daily['daily_return']).cumprod() - 1
    return daily
