"""Market data persistence: queries only, no workflow."""

import sqlite3
from collections.abc import Iterable
from datetime import date, datetime

from portfolio_engine.modules.market_data.domain.assets import Asset, QuoteSource
from portfolio_engine.modules.market_data.domain.observations import (
    CashDistribution,
    IndexValue,
    Quote,
    Split,
)


def _day(text: str | None) -> date | None:
    return date.fromisoformat(text) if text else None


class AssetRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def upsert(self, assets: Iterable[Asset]) -> None:
        self.db.executemany(
            'INSERT INTO asset (id, ticker, name, type_id, category, currency_id, exchange, '
            'quote_source, provider_symbol, fixed_income_type_id, fee, index_name, isin) '
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) '
            'ON CONFLICT (id) DO UPDATE SET ticker = excluded.ticker, name = excluded.name, '
            'type_id = excluded.type_id, category = excluded.category, '
            'currency_id = excluded.currency_id, exchange = excluded.exchange, '
            'quote_source = excluded.quote_source, provider_symbol = excluded.provider_symbol, '
            'fixed_income_type_id = excluded.fixed_income_type_id, fee = excluded.fee, '
            'index_name = excluded.index_name, isin = excluded.isin',
            [
                (
                    a.id, a.ticker, a.name, a.type_id, a.category, int(a.currency),
                    a.exchange_code, a.quote_source and str(a.quote_source), a.provider_symbol,
                    a.fixed_income_type_id, a.fee, a.index, a.isin,
                )
                for a in assets
            ],
        )  # fmt: skip

    def list(self) -> list[Asset]:
        return [
            Asset(
                id=row['id'],
                ticker=row['ticker'],
                name=row['name'],
                type_id=row['type_id'],
                category=row['category'],
                currency=row['currency_id'],
                exchange_code=row['exchange'],
                quote_source=QuoteSource(row['quote_source']) if row['quote_source'] else None,
                provider_symbol=row['provider_symbol'],
                fixed_income_type_id=row['fixed_income_type_id'],
                fee=row['fee'],
                index=row['index_name'],
                isin=row['isin'],
            )
            for row in self.db.execute('SELECT * FROM asset ORDER BY id')
        ]


class QuoteRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def last_dates(self) -> dict[int, date]:
        return {
            row[0]: date.fromisoformat(row[1])
            for row in self.db.execute('SELECT asset_id, MAX(date) FROM quote GROUP BY asset_id')
        }

    def upsert(self, quotes: Iterable[Quote]) -> int:
        """Stores the closes as traded; `restate` derives `close` afterwards."""
        rows = [(q.asset_id, q.date.isoformat(), q.close, q.close, q.source) for q in quotes]
        self.db.executemany(
            'INSERT INTO quote (asset_id, date, close, raw_close, source) VALUES (?, ?, ?, ?, ?) '
            'ON CONFLICT (asset_id, date) DO UPDATE SET raw_close = excluded.raw_close, '
            'close = excluded.raw_close, source = excluded.source',
            rows,
        )
        return len(rows)

    def restate(self, asset_id: int, splits: list[Split]) -> None:
        """`close` = `raw_close` divided by every split after the session, so
        the whole series is in today's shares."""
        self.db.execute('UPDATE quote SET close = raw_close WHERE asset_id = ?', [asset_id])
        for split in splits:
            self.db.execute(
                'UPDATE quote SET close = close / ? WHERE asset_id = ? AND date < ?',
                [split.factor, asset_id, split.date.isoformat()],
            )

    def history(self) -> list[sqlite3.Row]:
        return self.db.execute(
            'SELECT asset_id, date, close, raw_close FROM quote ORDER BY asset_id, date'
        ).fetchall()


class UsdBrlRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def last_date(self) -> date | None:
        return _day(self.db.execute('SELECT MAX(date) FROM usd_brl').fetchone()[0])

    def upsert(self, rates: Iterable[tuple[date, float]], source: str) -> int:
        rows = [(day.isoformat(), rate, source) for day, rate in rates]
        self.db.executemany(
            'INSERT INTO usd_brl (date, usd_brl, source) VALUES (?, ?, ?) '
            'ON CONFLICT (date) DO UPDATE SET usd_brl = excluded.usd_brl',
            rows,
        )
        return len(rows)

    def history(self) -> list[sqlite3.Row]:
        return self.db.execute('SELECT date, usd_brl FROM usd_brl ORDER BY date').fetchall()


class IndexRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def last_date(self, name: str) -> date | None:
        row = self.db.execute('SELECT MAX(date) FROM index_history WHERE index_name = ?', [name])
        return _day(row.fetchone()[0])

    def upsert(self, values: Iterable[IndexValue], source: str) -> int:
        rows = [(v.index_name, v.date.isoformat(), v.value, source) for v in values]
        self.db.executemany(
            'INSERT INTO index_history (index_name, date, value, source) VALUES (?, ?, ?, ?) '
            'ON CONFLICT (index_name, date) DO UPDATE SET value = excluded.value',
            rows,
        )
        return len(rows)

    def history(self, name: str) -> list[sqlite3.Row]:
        return self.db.execute(
            'SELECT date, value FROM index_history WHERE index_name = ? ORDER BY date', [name]
        ).fetchall()


class CorporateEventRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def replace_splits(self, asset_id: int, splits: list[Split]) -> None:
        """The provider's page lists every event: it replaces what was stored."""
        self.db.execute('DELETE FROM corporate_event WHERE asset_id = ?', [asset_id])
        self.db.executemany(
            'INSERT INTO corporate_event (asset_id, date, type, factor) VALUES (?, ?, ?, ?)',
            [(s.asset_id, s.date.isoformat(), s.type, s.factor) for s in splits],
        )

    def splits(self, asset_id: int | None = None) -> list[Split]:
        query = 'SELECT * FROM corporate_event'
        rows = self.db.execute(
            query + (' WHERE asset_id = ?' if asset_id is not None else '') + ' ORDER BY date',
            [asset_id] if asset_id is not None else [],
        )
        return [
            Split(
                asset_id=row['asset_id'],
                date=date.fromisoformat(row['date']),
                type=row['type'],
                factor=row['factor'],
            )
            for row in rows
        ]

    def replace_distributions(self, asset_id: int, items: list[CashDistribution]) -> None:
        self.db.execute('DELETE FROM cash_distribution WHERE asset_id = ?', [asset_id])
        self.db.executemany(
            'INSERT INTO cash_distribution (asset_id, last_day_before, label, value_per_share, '
            'payment_date) VALUES (?, ?, ?, ?, ?)',
            [
                (
                    d.asset_id,
                    d.last_day_before.isoformat(),
                    d.label,
                    d.value_per_share,
                    d.payment_date and d.payment_date.isoformat(),
                )
                for d in items
            ],
        )

    def distributions(self) -> list[CashDistribution]:
        return [
            CashDistribution(
                asset_id=row['asset_id'],
                last_day_before=date.fromisoformat(row['last_day_before']),
                label=row['label'],
                value_per_share=row['value_per_share'],
                payment_date=_day(row['payment_date']),
            )
            for row in self.db.execute('SELECT * FROM cash_distribution ORDER BY last_day_before')
        ]


class IngestionRunRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def add(self, *, source: str, started_at: datetime, rows: int, status: str, detail: str = ''):
        self.db.execute(
            'INSERT INTO ingestion_run (source, started_at, finished_at, rows, status, detail) '
            'VALUES (?, ?, ?, ?, ?, ?)',
            [source, started_at.isoformat(), datetime.now().isoformat(), rows, status, detail],
        )

    def latest(self, limit: int = 50) -> list[sqlite3.Row]:
        return self.db.execute(
            'SELECT * FROM ingestion_run ORDER BY id DESC LIMIT ?', [limit]
        ).fetchall()
