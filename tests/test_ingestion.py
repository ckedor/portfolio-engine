"""Ingestion: incremental, idempotent, one transaction per source."""

import shutil
import sqlite3
from datetime import date

import pytest

from portfolio_engine import composition, config


def _rows(path, sql):
    with sqlite3.connect(path) as db:
        return db.execute(sql).fetchall()


QUOTES = 'SELECT asset_id, date, close, raw_close FROM quote ORDER BY asset_id, date'


def test_a_second_run_finds_nothing_to_bring(empty_database):
    first = composition.build_ingestion_service().ingest()
    assert all(result.status == 'ok' for result in first)
    second = composition.build_ingestion_service().ingest()
    assert {r.source: r.rows for r in second if r.source != 'catalog'} == {
        r.source: 0 for r in second if r.source != 'catalog'
    }


def test_two_runs_a_year_apart_store_what_one_run_does(empty_database, tmp_path, monkeypatch):
    monkeypatch.setattr(config, 'TODAY', date(2025, 12, 31))
    composition.build_ingestion_service().ingest()
    monkeypatch.setattr(config, 'TODAY', date(2026, 11, 30))
    composition.build_ingestion_service().ingest()
    incremental = _rows(empty_database, QUOTES)

    whole = tmp_path / 'whole.db'
    monkeypatch.setattr(config, 'DATABASE_PATH', whole)
    composition.migrate_database()
    composition.build_ingestion_service().ingest()
    assert incremental == _rows(whole, QUOTES)
    assert _rows(empty_database, 'SELECT * FROM usd_brl') == _rows(whole, 'SELECT * FROM usd_brl')


def test_closes_before_a_split_are_restated_and_the_traded_price_kept(database):
    [(close, raw)] = _rows(
        database, "SELECT close, raw_close FROM quote WHERE asset_id = 5 AND date = '2024-04-15'"
    )
    assert close == pytest.approx(raw / 2)
    [(close, raw)] = _rows(
        database, "SELECT close, raw_close FROM quote WHERE asset_id = 5 AND date = '2024-04-16'"
    )
    assert close == raw


def test_a_provider_that_fails_leaves_no_rows_and_a_failed_run(
    empty_database, tmp_path, monkeypatch
):
    market = tmp_path / 'market'
    shutil.copytree(config.MARKET_DIR, market)
    (market / 'tiingo/daily/voo.json').write_text('not json')
    monkeypatch.setattr(config, 'MARKET_DIR', market)

    results = {r.source: r for r in composition.build_ingestion_service().ingest()}
    assert results['tiingo:VOO'].status == 'failed'
    assert results['tiingo:AAPL'].status == 'ok'
    assert _rows(empty_database, 'SELECT COUNT(*) FROM quote WHERE asset_id = 11') == [(0,)]
    [(status,)] = _rows(
        empty_database, "SELECT status FROM ingestion_run WHERE source = 'tiingo:VOO'"
    )
    assert status == 'failed'
