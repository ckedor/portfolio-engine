from types import SimpleNamespace

import pandas as pd
import pytest

from portfolio_engine.modules.portfolio.domain.positions import (
    build_position_df,
    build_transactions_df,
)


def _transactions(entries: list[tuple[str, float]]) -> pd.DataFrame:
    return pd.DataFrame(
        {
            'date': pd.to_datetime([date for date, _ in entries]),
            'quantity': [quantity for _, quantity in entries],
            'transaction_price_brl': 10.0,
            'transaction_price_usd': 2.0,
            'average_price': 10.0,
            'average_price_usd': 2.0,
        }
    )


def _prices(end_date: str) -> pd.DataFrame:
    dates = pd.date_range('2026-01-01', end_date)
    return pd.DataFrame({'date': dates, 'price': 10.0, 'price_usd': 2.0})


def test_build_position_trims_zeros_after_final_exit():
    result = build_position_df(
        transactions_df=_transactions([('2026-01-01', 10), ('2026-01-03', -10)]),
        prices_df=_prices('2026-01-06'),
        dividends_agg=pd.DataFrame(),
    )

    assert result['date'].max() == pd.Timestamp('2026-01-02')
    assert result['quantity'].tolist() == [10.0, 10.0]


def test_build_position_preserves_zeros_before_repurchase():
    result = build_position_df(
        transactions_df=_transactions([('2026-01-01', 10), ('2026-01-03', -10), ('2026-01-06', 5)]),
        prices_df=_prices('2026-01-06'),
        dividends_agg=pd.DataFrame(),
    )

    assert result['quantity'].tolist() == [10.0, 10.0, 0.0, 0.0, 0.0, 5.0]


def test_a_split_restates_the_quantity_and_keeps_what_was_paid():
    """40 shares at 80.00, split 1:10, then 100 more at 9.00."""
    rows = [
        {'date': '2024-03-01', 'quantity': 40, 'price': 80.0, 'price_usd': 16.0},
        {'date': '2024-12-26', 'quantity': 100, 'price': 9.0, 'price_usd': 1.5},
    ]
    trades = build_transactions_df(rows, [SimpleNamespace(date='2024-12-17', factor=10)])

    assert trades['quantity'].tolist() == [400, 100]
    paid = trades['quantity'] * trades['transaction_price_brl']
    assert paid.tolist() == pytest.approx([3200.0, 900.0])
    assert trades['average_price'].tolist() == pytest.approx([8.0, 8.2])
