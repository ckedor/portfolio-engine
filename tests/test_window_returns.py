from datetime import date

import pytest

from portfolio_engine.modules.portfolio.domain.returns import ReturnFrequency, window_returns


def _rows(*points):
    return [{'date': day, 'daily_return': value} for day, value in points]


def test_the_window_compounds_its_days_both_ends_included():
    rows = _rows(
        (date(2024, 12, 31), 0.5),
        (date(2025, 1, 1), 0.10),
        (date(2025, 1, 31), 0.10),
        (date(2025, 2, 3), -0.5),
    )

    result = window_returns(rows, start_date=date(2025, 1, 1), end_date=date(2025, 1, 31))

    assert result.total_return == pytest.approx(1.1 * 1.1 - 1)
    assert [(p.period, p.value) for p in result.periods] == [('2025-01', pytest.approx(0.21))]


def test_periods_split_by_year():
    rows = _rows((date(2024, 1, 2), 0.10), (date(2025, 6, 2), 0.20))

    result = window_returns(rows, frequency=ReturnFrequency.YEAR)

    assert [p.period for p in result.periods] == ['2024', '2025']


def test_cagr_annualizes_any_window_with_more_than_one_day():
    rows = _rows((date(2025, 1, 1), 0.0), (date(2025, 1, 31), 0.10))

    result = window_returns(rows)
    one_day = window_returns(rows, start_date=date(2025, 1, 31))

    assert result.cagr == pytest.approx(1.1 ** (365.25 / 30) - 1)
    assert one_day.cagr is None


def test_a_window_with_no_day_is_none():
    assert window_returns(_rows((date(2024, 1, 2), 0.1)), start_date=date(2025, 1, 1)) is None
