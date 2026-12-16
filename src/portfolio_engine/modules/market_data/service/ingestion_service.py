"""Bringing the market into the database.

Each source is its own transaction, with the run that records it: a source
that fails leaves no rows and a failed run, and the others still land. Every
step asks only for what is missing, from the day after the last one stored, so
running it again is cheap and changes nothing.

Order matters once: a B3 asset's closes are restated for its splits, so the
corporate events come before the quotes.
"""

from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta

from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.modules.market_data.adapters.market_data_provider import (
    INDEX_SERIES,
    MarketDataProvider,
)
from portfolio_engine.modules.market_data.domain.assets import CATALOG, QuoteSource
from portfolio_engine.modules.market_data.domain.observations import CashDistribution


@dataclass(frozen=True)
class IngestionResult:
    source: str
    rows: int
    status: str
    detail: str = ''


class MarketDataIngestionService:
    def __init__(
        self, uow: UnitOfWork, provider: MarketDataProvider, *, history_start: date
    ) -> None:
        self.uow = uow
        self.provider = provider
        self.history_start = history_start

    def ingest(self) -> list[IngestionResult]:
        results = [self._run('catalog', self._register_assets)]
        results.append(self._run('bcb:usd_brl', self._ingest_usd_brl))
        results += [self._run(f'bcb:{name}', self._index_step(name)) for name in INDEX_SERIES]
        results.append(self._run('corporate_events', self._ingest_corporate_events))
        results.append(self._run('b3:quotes', self._ingest_b3_quotes))
        with self.uow as uow:
            singles = [a for a in uow.assets.list() if a.quote_source not in (None, QuoteSource.B3)]
        for asset in singles:
            results.append(
                self._run(f'{asset.quote_source}:{asset.ticker}', self._quote_step(asset.id))
            )
        return results

    def runs(self) -> list[dict]:
        with self.uow as uow:
            return [dict(row) for row in uow.ingestion_runs.latest()]

    def _run(self, source: str, step: Callable[[UnitOfWork], int]) -> IngestionResult:
        started = datetime.now()
        try:
            with self.uow as uow:
                rows = step(uow)
                uow.ingestion_runs.add(source=source, started_at=started, rows=rows, status='ok')
                uow.commit()
        except Exception as error:
            # The step's rows were rolled back with its scope; only the failure stays.
            detail = f'{type(error).__name__}: {error}'
            with self.uow as uow:
                uow.ingestion_runs.add(
                    source=source, started_at=started, rows=0, status='failed', detail=detail
                )
                uow.commit()
            return IngestionResult(source, 0, 'failed', detail)
        return IngestionResult(source, rows, 'ok')

    def _since(self, last: date | None) -> date:
        return last + timedelta(days=1) if last else self.history_start

    def _register_assets(self, uow: UnitOfWork) -> int:
        uow.assets.upsert(CATALOG)
        return len(CATALOG)

    def _ingest_usd_brl(self, uow: UnitOfWork) -> int:
        rates = self.provider.get_usd_brl(start=self._since(uow.usd_brl.last_date()))
        return uow.usd_brl.upsert(rates, source='bcb')

    def _index_step(self, name: str) -> Callable[[UnitOfWork], int]:
        def step(uow: UnitOfWork) -> int:
            last = uow.indexes.last_date(name)
            values = self.provider.get_index(name, start=self._since(last))
            # A monthly series answers with the month of `start`, already stored.
            return uow.indexes.upsert(
                [v for v in values if not last or v.date > last], source='bcb'
            )

        return step

    def _ingest_corporate_events(self, uow: UnitOfWork) -> int:
        """Each provider lists every event of an asset, so it replaces what is
        stored, and a new split restates the B3 closes already there (Yahoo's
        come restated). Counts only what changed."""
        changed = 0
        stored = uow.events.distributions()
        for asset in uow.assets.list():
            if asset.quote_source not in (QuoteSource.B3, QuoteSource.YAHOO):
                continue
            splits, listed = self.provider.get_corporate_events(asset, start=self.history_start)
            if splits != uow.events.splits(asset.id):
                uow.events.replace_splits(asset.id, splits)
                if asset.quote_source == QuoteSource.B3:
                    uow.quotes.restate(asset.id, splits)
                changed += len(splits)
            # Two payments of one kind with the same dates (JCP declared twice)
            # are one distribution of their sum. Installments, paid on
            # different days, stay apart.
            merged: dict[tuple, CashDistribution] = {}
            for item in listed:
                key = (item.last_day_before, item.label, item.payment_date)
                if key in merged:
                    item = replace(
                        item, value_per_share=merged[key].value_per_share + item.value_per_share
                    )
                merged[key] = item
            distributions = sorted(
                merged.values(),
                key=lambda d: (d.last_day_before, d.label, d.payment_date or date.min),
            )
            if distributions != sorted(
                (d for d in stored if d.asset_id == asset.id),
                key=lambda d: (d.last_day_before, d.label, d.payment_date or date.min),
            ):
                uow.events.replace_distributions(asset.id, distributions)
                changed += len(distributions)
        return changed

    def _ingest_b3_quotes(self, uow: UnitOfWork) -> int:
        assets = [a for a in uow.assets.list() if a.quote_source == QuoteSource.B3]
        last = uow.quotes.last_dates()
        # One pass over B3's files for every asset, from the one furthest behind.
        start = min((self._since(last.get(a.id)) for a in assets), default=self.history_start)
        quotes = [
            q
            for q in self.provider.get_b3_quotes(assets, start=start)
            if q.asset_id not in last or q.date > last[q.asset_id]
        ]
        rows = uow.quotes.upsert(quotes)
        for asset_id in {q.asset_id for q in quotes}:
            uow.quotes.restate(asset_id, uow.events.splits(asset_id))
        return rows

    def _quote_step(self, asset_id: int) -> Callable[[UnitOfWork], int]:
        def step(uow: UnitOfWork) -> int:
            asset = next(a for a in uow.assets.list() if a.id == asset_id)
            start = self._since(uow.quotes.last_dates().get(asset_id))
            return uow.quotes.upsert(self.provider.get_quotes(asset, start=start))

        return step
