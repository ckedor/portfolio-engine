"""The database schema, as numbered migrations.

`PRAGMA user_version` holds the last one applied; `migrate` runs the rest, in
order, each in its own transaction. A migration is never edited once it
exists: a change is a new one at the end.
"""

import sqlite3

MIGRATIONS: list[str] = [
    # 1: market data and the portfolio
    """
    CREATE TABLE asset (
        id INTEGER PRIMARY KEY,
        ticker TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        type_id INTEGER NOT NULL,
        category TEXT NOT NULL,
        currency_id INTEGER NOT NULL,
        exchange TEXT,
        quote_source TEXT,
        provider_symbol TEXT,
        fixed_income_type_id INTEGER,
        fee REAL NOT NULL DEFAULT 0,
        index_name TEXT
    );

    -- `close` is restated for splits, so a series reads as one share all the
    -- way; `raw_close` is what the session traded at.
    CREATE TABLE quote (
        asset_id INTEGER NOT NULL REFERENCES asset(id),
        date TEXT NOT NULL,
        close REAL NOT NULL,
        raw_close REAL NOT NULL,
        source TEXT NOT NULL,
        PRIMARY KEY (asset_id, date)
    );

    CREATE TABLE usd_brl (
        date TEXT PRIMARY KEY,
        usd_brl REAL NOT NULL,
        source TEXT NOT NULL
    );

    -- Daily (CDI) or monthly (IPCA) variation, in %.
    CREATE TABLE index_history (
        index_name TEXT NOT NULL,
        date TEXT NOT NULL,
        value REAL NOT NULL,
        source TEXT NOT NULL,
        PRIMARY KEY (index_name, date)
    );

    -- From `date` on, a holder has `factor` times the shares.
    CREATE TABLE corporate_event (
        asset_id INTEGER NOT NULL REFERENCES asset(id),
        date TEXT NOT NULL,
        type TEXT NOT NULL,
        factor REAL NOT NULL,
        PRIMARY KEY (asset_id, date, type)
    );

    -- Paid per share to whoever held it at the end of `last_day_before`.
    CREATE TABLE cash_distribution (
        asset_id INTEGER NOT NULL REFERENCES asset(id),
        last_day_before TEXT NOT NULL,
        label TEXT NOT NULL,
        value_per_share REAL NOT NULL,
        payment_date TEXT,
        PRIMARY KEY (asset_id, last_day_before, label)
    );

    CREATE TABLE ingestion_run (
        id INTEGER PRIMARY KEY,
        source TEXT NOT NULL,
        started_at TEXT NOT NULL,
        finished_at TEXT NOT NULL,
        rows INTEGER NOT NULL,
        status TEXT NOT NULL,
        detail TEXT
    );

    CREATE TABLE trade (
        id INTEGER PRIMARY KEY,
        asset_id INTEGER NOT NULL REFERENCES asset(id),
        broker_id INTEGER NOT NULL,
        day TEXT NOT NULL,
        quantity REAL NOT NULL,
        price REAL NOT NULL,
        price_usd REAL NOT NULL,
        fees REAL NOT NULL DEFAULT 0
    );

    -- The consolidated reads: what the API serves.
    CREATE TABLE position_daily (
        asset_id INTEGER NOT NULL REFERENCES asset(id),
        date TEXT NOT NULL,
        quantity REAL NOT NULL,
        price REAL NOT NULL,
        average_price REAL NOT NULL,
        total_invested REAL NOT NULL,
        dividend REAL NOT NULL,
        acc_return REAL NOT NULL,
        twelve_months_return REAL,
        cagr REAL,
        PRIMARY KEY (asset_id, date)
    );

    -- scope 'portfolio' (key '') or 'category' (key = its name).
    CREATE TABLE return_series (
        scope TEXT NOT NULL,
        scope_key TEXT NOT NULL,
        date TEXT NOT NULL,
        value REAL NOT NULL,
        daily_return REAL NOT NULL,
        acc_return REAL NOT NULL,
        PRIMARY KEY (scope, scope_key, date)
    );

    CREATE TABLE consolidation (
        id INTEGER PRIMARY KEY,
        finished_at TEXT NOT NULL,
        as_of TEXT NOT NULL,
        trades INTEGER NOT NULL,
        duration_ms REAL NOT NULL
    );
    """,
    # B3 lists a company's events once per share class: the ISIN says which
    # are this asset's. And one distribution can be paid in installments, so
    # the payment date is part of its key.
    """
    ALTER TABLE asset ADD COLUMN isin TEXT;

    CREATE TABLE cash_distribution_new (
        asset_id INTEGER NOT NULL REFERENCES asset(id),
        last_day_before TEXT NOT NULL,
        label TEXT NOT NULL,
        value_per_share REAL NOT NULL,
        payment_date TEXT,
        PRIMARY KEY (asset_id, last_day_before, label, payment_date)
    );
    INSERT INTO cash_distribution_new SELECT * FROM cash_distribution;
    DROP TABLE cash_distribution;
    ALTER TABLE cash_distribution_new RENAME TO cash_distribution;
    """,
]


def migrate(connection: sqlite3.Connection) -> int:
    """Apply the migrations not applied yet. Returns how many ran."""
    applied = connection.execute('PRAGMA user_version').fetchone()[0]
    for number, script in enumerate(MIGRATIONS[applied:], start=applied + 1):
        connection.executescript(f'BEGIN; {script}; PRAGMA user_version = {number}; COMMIT;')
    return len(MIGRATIONS) - applied
