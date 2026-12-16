"""The only way a service reaches the database.

    with self.uow as uow:
        uow.trades.save(trade)
        uow.commit()

One scope per use case: entering opens a connection and a transaction, and
leaving rolls back whatever was not committed. A scope is not entered twice.
"""

from pathlib import Path

from portfolio_engine.infra.db.connection import connect
from portfolio_engine.modules.market_data.repositories import (
    AssetRepository,
    CorporateEventRepository,
    IndexRepository,
    IngestionRunRepository,
    QuoteRepository,
    UsdBrlRepository,
)
from portfolio_engine.modules.portfolio.repositories import ConsolidatedRepository, TradeRepository


class UnitOfWork:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._db = None

    def __enter__(self) -> 'UnitOfWork':
        if self._db is not None:
            raise RuntimeError('This unit of work is already open')
        self._db = connect(self.path)
        self._db.execute('BEGIN')
        self.assets = AssetRepository(self._db)
        self.quotes = QuoteRepository(self._db)
        self.usd_brl = UsdBrlRepository(self._db)
        self.indexes = IndexRepository(self._db)
        self.events = CorporateEventRepository(self._db)
        self.ingestion_runs = IngestionRunRepository(self._db)
        self.trades = TradeRepository(self._db)
        self.consolidated = ConsolidatedRepository(self._db)
        return self

    def commit(self) -> None:
        self._db.execute('COMMIT')
        self._db.execute('BEGIN')

    def __exit__(self, *exc) -> None:
        try:
            self._db.execute('ROLLBACK')
        finally:
            self._db.close()
            self._db = None
