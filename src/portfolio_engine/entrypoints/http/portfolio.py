from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from portfolio_engine import composition
from portfolio_engine.modules.market_data.service.read_service import MarketDataReadService
from portfolio_engine.modules.portfolio.service.read_service import PortfolioReadService
from portfolio_engine.modules.portfolio.service.trade_service import (
    TradeNotFound,
    TradeRejected,
    TradeRequest,
    TradeService,
)

router = APIRouter(tags=['portfolio'])

TradeServiceDep = Annotated[TradeService, Depends(composition.build_trade_service)]


class TradeInput(BaseModel):
    asset_id: int
    day: date
    side: Annotated[str, Field(pattern='^(buy|sell)$')]
    quantity: Annotated[float, Field(gt=0, allow_inf_nan=False)]
    #: Unit price in the asset's own currency.
    price: Annotated[float, Field(gt=0, allow_inf_nan=False)]
    fees: Annotated[float, Field(ge=0, allow_inf_nan=False)] = 0.0

    def request(self) -> TradeRequest:
        return TradeRequest(**self.model_dump())


def _refused(error: Exception) -> HTTPException:
    if isinstance(error, TradeNotFound):
        return HTTPException(404, 'Trade not found')
    return HTTPException(422, str(error))


@router.get('/overview')
def overview(
    service: Annotated[PortfolioReadService, Depends(composition.build_portfolio_read_service)],
) -> dict:
    return service.overview()


@router.get('/trades')
def trades(
    service: TradeServiceDep,
    market: Annotated[MarketDataReadService, Depends(composition.build_market_read_service)],
) -> dict:
    assets = {asset.id: asset for asset in market.assets()}
    rows = []
    for trade in service.all():
        asset = assets[trade.asset_id]
        rows.append(
            {
                'id': trade.id,
                'asset_id': asset.id,
                'ticker': asset.ticker,
                'category': asset.category,
                'currency': 'USD' if asset.is_foreign else 'BRL',
                'day': trade.day.isoformat(),
                'side': 'buy' if trade.quantity > 0 else 'sell',
                'quantity': abs(trade.quantity),
                'price': trade.price_usd if asset.is_foreign else trade.price,
                'total_brl': abs(trade.quantity) * trade.price,
                'fees': trade.fees,
            }
        )
    rows.sort(key=lambda row: (row['day'], row['id']), reverse=True)
    return {'trades': rows}


@router.post('/trades', status_code=201)
def create_trade(data: TradeInput, service: TradeServiceDep) -> dict:
    try:
        trade, consolidation = service.create(data.request())
    except (TradeRejected, TradeNotFound) as error:
        raise _refused(error) from error
    return {'id': trade.id, 'calculation_ms': round(consolidation.duration_ms, 1)}


@router.put('/trades/{trade_id}')
def update_trade(trade_id: int, data: TradeInput, service: TradeServiceDep) -> dict:
    try:
        trade, consolidation = service.update(trade_id, data.request())
    except (TradeRejected, TradeNotFound) as error:
        raise _refused(error) from error
    return {'id': trade.id, 'calculation_ms': round(consolidation.duration_ms, 1)}


@router.delete('/trades/{trade_id}')
def delete_trade(trade_id: int, service: TradeServiceDep) -> dict:
    try:
        consolidation = service.delete(trade_id)
    except (TradeRejected, TradeNotFound) as error:
        raise _refused(error) from error
    return {'id': trade_id, 'calculation_ms': round(consolidation.duration_ms, 1)}
