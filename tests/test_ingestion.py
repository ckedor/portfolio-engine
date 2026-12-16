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
    (market / 'yahoo/chart/VOO.json').write_text('not json')
    monkeypatch.setattr(config, 'MARKET_DIR', market)

    results = {r.source: r for r in composition.build_ingestion_service().ingest()}
    assert results['yahoo:VOO'].status == 'failed'
    assert results['yahoo:AAPL'].status == 'ok'
    assert _rows(empty_database, 'SELECT COUNT(*) FROM quote WHERE asset_id = 11') == [(0,)]
    [(status,)] = _rows(
        empty_database, "SELECT status FROM ingestion_run WHERE source = 'yahoo:VOO'"
    )
    assert status == 'failed'


def test_only_the_assets_own_share_class_events_are_kept(database):
    # B3 lists BBAS's 2024 split once for each of its three ISINs.
    assert _rows(database, 'SELECT date, type, factor FROM corporate_event WHERE asset_id = 5') == [
        ('2024-04-16', 'DESDOBRAMENTO', 2.0)
    ]
    # Itaú's 3% bonus issue of December 2025, and nothing from before 2022.
    assert _rows(database, 'SELECT date, factor FROM corporate_event WHERE asset_id = 3') == [
        ('2025-12-24', 1.03)
    ]


def test_a_distribution_paid_in_installments_is_one_row_per_installment(database):
    # WEG's dividend of December 2025 pays a third in each of three Augusts.
    assert _rows(
        database,
        'SELECT payment_date, value_per_share FROM cash_distribution '
        "WHERE asset_id = 4 AND label = 'DIVIDENDO' ORDER BY payment_date",
    ) == [
        ('2026-08-12', pytest.approx(0.412831673)),
        ('2027-08-11', pytest.approx(0.412831673)),
        ('2028-08-16', pytest.approx(0.412831673)),
    ]


def test_the_second_migration_keeps_the_stored_distributions(tmp_path):
    from portfolio_engine.infra.db.connection import connect
    from portfolio_engine.infra.db.schema import MIGRATIONS, migrate

    db = connect(tmp_path / 'old.db')
    db.executescript(f'BEGIN; {MIGRATIONS[0]}; PRAGMA user_version = 1; COMMIT;')
    db.execute(
        'INSERT INTO asset (id, ticker, name, type_id, category, currency_id) '
        "VALUES (4, 'WEGE3', 'WEG ON', 1, 'Stocks', 1)"
    )
    db.execute(
        "INSERT INTO cash_distribution VALUES (4, '2025-12-19', 'DIVIDENDO', 1.2, '2028-08-16')"
    )
    assert migrate(db) == 1
    assert [tuple(row) for row in db.execute('SELECT * FROM cash_distribution')] == [
        (4, '2025-12-19', 'DIVIDENDO', 1.2, '2028-08-16')
    ]
