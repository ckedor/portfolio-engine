"""Portfolio persistence: the trades and the consolidated reads."""

import sqlite3
from collections.abc import Iterable
from datetime import date, datetime

import pandas as pd

from portfolio_engine.modules.portfolio.domain.portfolio import Trade

_TRADE_COLUMNS = ('id', 'asset_id', 'broker_id', 'day', 'quantity', 'price', 'price_usd', 'fees')


class TradeRepository:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def list(self) -> list[Trade]:
        rows = self.db.execute(f'SELECT {", ".join(_TRADE_COLUMNS)} FROM trade ORDER BY id')
        return [
            Trade(
                **{**dict(zip(_TRADE_COLUMNS, row, strict=True)), 'day': date.fromisoformat(row[3])}
            )
            for row in rows
        ]

    def count(self) -> int:
        return self.db.execute('SELECT COUNT(*) FROM trade').fetchone()[0]

    def next_id(self) -> int:
        return self.db.execute('SELECT COALESCE(MAX(id), 0) + 1 FROM trade').fetchone()[0]

    def save(self, trade: Trade) -> None:
        values = [
            trade.day.isoformat() if c == 'day' else getattr(trade, c) for c in _TRADE_COLUMNS
        ]
        self.db.execute(
            f'INSERT OR REPLACE INTO trade ({", ".join(_TRADE_COLUMNS)}) '
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            values,
        )

    def add_many(self, trades: Iterable[Trade]) -> None:
        for trade in trades:
            self.save(trade)

    def delete(self, trade_id: int) -> bool:
        return self.db.execute('DELETE FROM trade WHERE id = ?', [trade_id]).rowcount > 0


class ConsolidatedRepository:
    """The tables a consolidation fills and the API reads."""

    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db

    def replace(
        self,
        *,
        positions: dict[int, pd.DataFrame],
        series: dict[tuple[str, str], pd.DataFrame],
    ) -> None:
        self.db.execute('DELETE FROM position_daily')
        self.db.execute('DELETE FROM return_series')
        for asset_id, frame in positions.items():
            self.db.executemany(
                'INSERT INTO position_daily (asset_id, date, quantity, price, average_price, '
                'total_invested, dividend, acc_return, twelve_months_return, cagr) '
                'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                (
                    (
                        asset_id,
                        row.date.date().isoformat(),
                        float(row.quantity),
                        float(row.price),
                        float(row.average_price),
                        float(row.total_invested),
                        float(row.dividend),
                        float(row.acc_return),
                        None
                        if pd.isna(row.twelve_months_return)
                        else float(row.twelve_months_return),
                        None if pd.isna(row.cagr) else float(row.cagr),
                    )
                    for row in frame.itertuples(index=False)
                ),
            )
        for (scope, key), frame in series.items():
            self.db.executemany(
                'INSERT INTO return_series (scope, scope_key, date, value, daily_return, acc_return) '
                'VALUES (?, ?, ?, ?, ?, ?)',
                (
                    (scope, key, row.date.date().isoformat(), float(row.value),
                     float(row.daily_return), float(row.acc_return))
                    for row in frame.itertuples(index=False)
                ),
            )  # fmt: skip

    def stamp(self, *, as_of: date, trades: int, duration_ms: float) -> None:
        self.db.execute(
            'INSERT INTO consolidation (finished_at, as_of, trades, duration_ms) VALUES (?, ?, ?, ?)',
            [datetime.now().isoformat(), as_of.isoformat(), trades, duration_ms],
        )

    def last_stamp(self) -> sqlite3.Row | None:
        return self.db.execute('SELECT * FROM consolidation ORDER BY id DESC LIMIT 1').fetchone()

    def last_positions(self) -> list[sqlite3.Row]:
        """Each asset's row on its last consolidated day."""
        return self.db.execute(
            'SELECT p.*, (SELECT SUM(dividend) FROM position_daily d WHERE d.asset_id = p.asset_id) '
            'AS dividends FROM position_daily p '
            'WHERE p.date = (SELECT MAX(date) FROM position_daily WHERE asset_id = p.asset_id)'
        ).fetchall()

    def series(self, scope: str, key: str = '') -> list[sqlite3.Row]:
        return self.db.execute(
            'SELECT date, value, daily_return, acc_return FROM return_series '
            'WHERE scope = ? AND scope_key = ? ORDER BY date',
            [scope, key],
        ).fetchall()

    def scope_keys(self, scope: str) -> list[str]:
        rows = self.db.execute(
            'SELECT DISTINCT scope_key FROM return_series WHERE scope = ?', [scope]
        )
        return [row[0] for row in rows]
