"""Trades: the only thing a person edits. Each change is consolidated at once."""

from dataclasses import dataclass
from datetime import date

from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.modules.portfolio.domain.portfolio import Trade
from portfolio_engine.modules.portfolio.service.consolidation_service import (
    ConsolidationResult,
    ConsolidationService,
)

QUANTITY_TOLERANCE = 1e-6
DOMESTIC_BROKER, FOREIGN_BROKER = 1, 2


class TradeRejected(ValueError):
    """The trade cannot be: an unknown asset, a day out of range, a sale of
    more than is held."""


class TradeNotFound(LookupError):
    pass


@dataclass(frozen=True, kw_only=True)
class TradeRequest:
    asset_id: int
    day: date
    side: str
    quantity: float
    #: Unit price in the asset's own currency.
    price: float
    fees: float = 0.0


class TradeService:
    def __init__(
        self,
        uow: UnitOfWork,
        consolidation: ConsolidationService,
        *,
        history_start: date,
        today: date,
    ) -> None:
        self.uow = uow
        self.consolidation = consolidation
        self.history_start = history_start
        self.today = today

    def all(self) -> list[Trade]:
        with self.uow as uow:
            return uow.trades.list()

    def create(self, request: TradeRequest) -> tuple[Trade, ConsolidationResult]:
        return self._save(None, request)

    def update(self, trade_id: int, request: TradeRequest) -> tuple[Trade, ConsolidationResult]:
        return self._save(trade_id, request)

    def delete(self, trade_id: int) -> ConsolidationResult:
        with self.uow as uow:
            trades = uow.trades.list()
            if all(trade.id != trade_id for trade in trades):
                raise TradeNotFound(trade_id)
            self._check_holdings(uow, [t for t in trades if t.id != trade_id])
            uow.trades.delete(trade_id)
            uow.commit()
        return self.consolidation.consolidate()

    def _save(
        self, trade_id: int | None, request: TradeRequest
    ) -> tuple[Trade, ConsolidationResult]:
        with self.uow as uow:
            trades = uow.trades.list()
            if trade_id is not None and all(trade.id != trade_id for trade in trades):
                raise TradeNotFound(trade_id)
            trade = self._build(uow, trade_id or uow.trades.next_id(), request)
            kept = [t for t in trades if t.id != trade.id]
            self._check_holdings(uow, [*kept, trade])
            uow.trades.save(trade)
            uow.commit()
        return trade, self.consolidation.consolidate()

    def _build(self, uow: UnitOfWork, trade_id: int, request: TradeRequest) -> Trade:
        asset = next((a for a in uow.assets.list() if a.id == request.asset_id), None)
        if asset is None:
            raise TradeRejected('Unknown asset')
        if not self.history_start <= request.day <= self.today:
            raise TradeRejected(f'The date must be between {self.history_start} and {self.today}')
        rates = [row for row in uow.usd_brl.history() if row['date'] <= request.day.isoformat()]
        if not rates:
            raise TradeRejected(f'No dollar rate on or before {request.day}')
        rate = rates[-1]['usd_brl']
        quantity = request.quantity if request.side == 'buy' else -request.quantity
        return Trade(
            id=trade_id,
            asset_id=asset.id,
            broker_id=FOREIGN_BROKER if asset.is_foreign else DOMESTIC_BROKER,
            day=request.day,
            quantity=quantity,
            price=round(request.price * rate if asset.is_foreign else request.price, 6),
            price_usd=round(request.price if asset.is_foreign else request.price / rate, 6),
            fees=request.fees,
        )

    def _check_holdings(self, uow: UnitOfWork, trades: list[Trade]) -> None:
        """No asset may ever be sold below zero, splits included."""
        if not trades:
            raise TradeRejected('The portfolio needs at least one trade')
        splits = uow.events.splits()
        tickers = {asset.id: asset.ticker for asset in uow.assets.list()}
        for asset_id in {trade.asset_id for trade in trades}:
            events = sorted((s for s in splits if s.asset_id == asset_id), key=lambda s: s.date)
            held = 0.0
            ordered = sorted(
                (t for t in trades if t.asset_id == asset_id), key=lambda t: (t.day, t.id)
            )
            for trade in ordered:
                while events and events[0].date <= trade.day:
                    held *= events.pop(0).factor
                held += trade.quantity
                if held < -QUANTITY_TOLERANCE:
                    raise TradeRejected(
                        f'{tickers[asset_id]}: sells more than is held on {trade.day}'
                    )
