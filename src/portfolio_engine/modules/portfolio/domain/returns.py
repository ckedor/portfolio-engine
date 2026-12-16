from dataclasses import dataclass
from datetime import date as date_type
from enum import StrEnum

import pandas as pd


def calculate_portfolio_daily_returns(pos_df: pd.DataFrame) -> pd.DataFrame:
    """
    Computes daily returns for each asset in a portfolio position DataFrame.
    Expects columns: date, asset_id, quantity, price, price_usd, dividend, dividend_usd.
    """
    df = pos_df.copy()
    df['date'] = pd.to_datetime(df['date'])
    df = df.sort_values(['date', 'asset_id'])

    # BRL
    df['value'] = df['quantity'] * df['price']
    df['contribution'] = df.groupby('asset_id')['quantity'].diff().fillna(0) * df['price']
    df['net_value_day'] = df.groupby('date')['value'].transform('sum') - df.groupby('date')[
        'contribution'
    ].transform('sum')

    df['asset_return'] = df.groupby('asset_id')['price'].pct_change(fill_method=None)
    base_valor = df['value'] - df['contribution']
    df['asset_return'] += df['dividend'] / base_valor.replace(0, pd.NA)
    df['asset_return'] = pd.to_numeric(df['asset_return'], errors='coerce').fillna(0)

    # USD
    df['value_usd'] = df['quantity'] * df['price_usd']
    df['contribution_usd'] = df.groupby('asset_id')['quantity'].diff().fillna(0) * df['price_usd']
    df['net_value_day_usd'] = df.groupby('date')['value_usd'].transform('sum') - df.groupby('date')[
        'contribution_usd'
    ].transform('sum')

    df['asset_return_usd'] = df.groupby('asset_id')['price_usd'].pct_change(fill_method=None)
    base_valor_usd = df['value_usd'] - df['contribution_usd']
    df['asset_return_usd'] += df['dividend_usd'] / base_valor_usd.replace(0, pd.NA)
    df['asset_return_usd'] = pd.to_numeric(df['asset_return_usd'], errors='coerce').fillna(0)

    return df


@dataclass(frozen=True, kw_only=True)
class AssetAccumulatedReturn:
    """An asset's accumulated return on one date, in one currency.

    `None` on a day the portfolio held none of it: there is nothing to have
    returned, and zero would read as a flat day.
    """

    date: date_type
    ticker: str
    acc_return: float | None


def asset_accumulated_returns(
    position_rows: list[dict], currency: str = 'BRL'
) -> list[AssetAccumulatedReturn]:
    """Accumulated return of each asset, compounding its daily returns.

    Expects the rows of an asset position read: date, asset_id, ticker,
    quantity, price, price_usd, dividend, dividend_usd.
    """
    if not position_rows:
        return []

    daily = calculate_portfolio_daily_returns(pd.DataFrame(position_rows))
    return_col = 'asset_return_usd' if currency == 'USD' else 'asset_return'

    daily = daily.sort_values(['ticker', 'date'])
    acc = (1 + daily[return_col]).groupby(daily['ticker']).cumprod() - 1
    acc = acc.where(daily['quantity'] != 0)

    return [
        AssetAccumulatedReturn(
            date=date.date(),
            ticker=ticker,
            acc_return=None if pd.isna(value) else float(value),
        )
        for date, ticker, value in zip(daily['date'], daily['ticker'], acc, strict=True)
    ]


class ReturnFrequency(StrEnum):
    MONTH = 'month'
    YEAR = 'year'


@dataclass(frozen=True, kw_only=True)
class PeriodReturn:
    period: str
    value: float


@dataclass(frozen=True, kw_only=True)
class WindowReturns:
    """A consolidated daily series compounded over a window, and per period.

    The window is inclusive at both ends: a day's return is what happened up to
    that day, so the return of 2025 includes the return of January 1st.
    """

    start_date: date_type
    end_date: date_type
    total_return: float
    cagr: float | None
    periods: list[PeriodReturn]


def window_returns(
    rows: list[dict],
    *,
    start_date: date_type | None = None,
    end_date: date_type | None = None,
    frequency: ReturnFrequency = ReturnFrequency.MONTH,
) -> WindowReturns | None:
    """Compound the `daily_return` of `rows` (date, daily_return) in the window.

    None when the window holds no day of the series.
    """
    if not rows:
        return None
    df = pd.DataFrame(rows)[['date', 'daily_return']]
    df['date'] = pd.to_datetime(df['date'])
    df['daily_return'] = pd.to_numeric(df['daily_return'], errors='coerce').fillna(0.0)
    if start_date is not None:
        df = df[df['date'] >= pd.Timestamp(start_date)]
    if end_date is not None:
        df = df[df['date'] <= pd.Timestamp(end_date)]
    if df.empty:
        return None

    growth = 1 + df['daily_return']
    first, last = df['date'].min(), df['date'].max()
    total = float(growth.prod() - 1)
    days = (last - first).days
    cagr = (1 + total) ** (365.25 / days) - 1 if days > 0 else None

    label = '%Y-%m' if frequency == ReturnFrequency.MONTH else '%Y'
    by_period = growth.groupby(df['date'].dt.strftime(label)).prod() - 1
    return WindowReturns(
        start_date=first.date(),
        end_date=last.date(),
        total_return=total,
        cagr=cagr,
        periods=[PeriodReturn(period=p, value=float(v)) for p, v in by_period.items()],
    )


@dataclass(frozen=True, kw_only=True)
class ScopeReturns:
    """The returns of one series of a portfolio: itself, a category, a type, a segment."""

    key: str
    name: str
    returns: WindowReturns
