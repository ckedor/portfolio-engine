"""The consolidation over the real market and the sample trades."""

import sqlite3
from datetime import date

import pandas as pd
import pytest

from portfolio_engine import composition, config
from portfolio_engine.modules.portfolio.service.consolidation_service import (
    build_portfolio,
    held_on,
)


def _rows(path, sql):
    with sqlite3.connect(path) as db:
        return db.execute(sql).fetchall()


def test_the_portfolio_is_worth_the_sum_of_its_positions(database):
    [(day, value)] = _rows(
        database,
        "SELECT date, value FROM return_series WHERE scope = 'portfolio' ORDER BY date DESC LIMIT 1",
    )
    [(total,)] = _rows(
        database, f"SELECT SUM(quantity * price) FROM position_daily WHERE date = '{day}'"
    )
    assert value == pytest.approx(total)


def test_quantities_follow_the_trades_through_the_split(database):
    trades = composition.build_trade_service().all()
    splits = composition.build_market_read_service().facts().splits
    for (asset_id,) in _rows(database, 'SELECT DISTINCT asset_id FROM position_daily'):
        [(quantity,)] = _rows(
            database,
            f'SELECT quantity FROM position_daily WHERE asset_id = {asset_id} '
            'ORDER BY date DESC LIMIT 1',
        )
        assert quantity == pytest.approx(held_on(trades, splits, asset_id, config.TODAY))


def test_dividends_are_what_was_held_times_what_was_paid(database):
    facts = composition.build_market_read_service().facts()
    trades = composition.build_trade_service().all()
    portfolio = build_portfolio(facts, trades, config.TODAY)
    hglg = [d for d in portfolio.dividends if d.asset_id == 6]
    assert hglg, 'HGLG11 pays every month'
    item = next(d for d in facts.distributions if d.asset_id == 6 and d.payment_date)
    paid = next(d for d in hglg if d.day == item.payment_date)
    held = held_on(trades, facts.splits, 6, item.last_day_before)
    assert paid.amount == pytest.approx(held * item.value_per_share)


def test_later_prices_do_not_change_earlier_days(database, monkeypatch):
    whole = pd.DataFrame(
        _rows(database, "SELECT date, value FROM return_series WHERE scope = 'portfolio'")
    )
    monkeypatch.setattr(config, 'TODAY', date(2025, 6, 30))
    composition.build_consolidation_service().consolidate()
    cut = pd.DataFrame(
        _rows(database, "SELECT date, value FROM return_series WHERE scope = 'portfolio'")
    )
    expected = whole[whole[0] <= '2025-06-30'].reset_index(drop=True)
    pd.testing.assert_frame_equal(cut, expected)


def test_a_us_dividend_is_paid_in_reais_at_that_days_ptax(database):
    facts = composition.build_market_read_service().facts()
    trades = composition.build_trade_service().all()
    portfolio = build_portfolio(facts, trades, config.TODAY)
    item = next(d for d in facts.distributions if d.asset_id == 12 and d.payment_date.year == 2025)
    paid = next(d for d in portfolio.dividends if d.asset_id == 12 and d.day == item.payment_date)
    held = held_on(trades, facts.splits, 12, item.last_day_before)
    assert paid.amount_usd == pytest.approx(held * item.value_per_share)
    rate = facts.usd_brl.set_index('date')['usd_brl'].asof(pd.Timestamp(item.payment_date))
    assert paid.amount == pytest.approx(paid.amount_usd * rate)
