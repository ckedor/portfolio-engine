"""An asset's accumulated return, as the asset screen charts it.

Compounded from the daily returns, dividends included, and absent — not zero —
on a day the portfolio held none of the asset.
"""

from datetime import date

import pytest

from portfolio_engine.modules.portfolio.domain.returns import asset_accumulated_returns


def _row(day: int, quantity: float, price: float, dividend: float = 0.0) -> dict:
    return {
        'date': date(2026, 3, day),
        'asset_id': 1,
        'ticker': 'PETR4',
        'quantity': quantity,
        'price': price,
        'price_usd': price / 5,
        'dividend': dividend,
        'dividend_usd': dividend / 5,
    }


@pytest.mark.unit
def test_daily_returns_compound_and_dividends_count():
    rows = [_row(2, 10, 10.0), _row(3, 10, 11.0), _row(4, 10, 11.0, dividend=11.0)]

    returns = asset_accumulated_returns(rows)

    assert [point.date for point in returns] == [
        date(2026, 3, 2),
        date(2026, 3, 3),
        date(2026, 3, 4),
    ]
    # 10 -> 11 is 10%; then R$ 11 of dividend over R$ 110 held is another 10%.
    assert [point.acc_return for point in returns] == pytest.approx([0.0, 0.1, 0.21])


@pytest.mark.unit
def test_a_day_without_the_asset_has_no_return():
    rows = [_row(2, 10, 10.0), _row(3, 0, 11.0)]

    returns = asset_accumulated_returns(rows)

    assert returns[1].acc_return is None


@pytest.mark.unit
def test_usd_reads_the_dollar_prices():
    # The dollar price falls while the real one holds: the currency decides.
    rows = [_row(2, 10, 10.0), {**_row(3, 10, 10.0), 'price_usd': 1.0}]

    [_, brl] = asset_accumulated_returns(rows, 'BRL')
    [_, usd] = asset_accumulated_returns(rows, 'USD')

    assert brl.acc_return == pytest.approx(0.0)
    assert usd.acc_return == pytest.approx(-0.5)


@pytest.mark.unit
def test_no_rows_is_no_returns():
    assert asset_accumulated_returns([]) == []
