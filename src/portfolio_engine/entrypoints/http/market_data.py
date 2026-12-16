from typing import Annotated

from fastapi import APIRouter, Depends

from portfolio_engine import composition
from portfolio_engine.core.constants import CURRENCY
from portfolio_engine.modules.market_data.service.ingestion_service import (
    MarketDataIngestionService,
)
from portfolio_engine.modules.market_data.service.read_service import MarketDataReadService
from portfolio_engine.modules.portfolio.service.consolidation_service import (
    ConsolidationService,
)

router = APIRouter(tags=['market data'])


@router.get('/assets')
def assets(
    service: Annotated[MarketDataReadService, Depends(composition.build_market_read_service)],
) -> list[dict]:
    return [
        {
            'id': asset.id,
            'ticker': asset.ticker,
            'name': asset.name,
            'currency': 'USD' if asset.currency == CURRENCY.USD else 'BRL',
        }
        for asset in service.assets()
    ]


@router.post('/ingestion')
def ingest(
    service: Annotated[MarketDataIngestionService, Depends(composition.build_ingestion_service)],
    consolidation: Annotated[
        ConsolidationService, Depends(composition.build_consolidation_service)
    ],
) -> dict:
    """Bring what is missing from the providers, and consolidate if anything came."""
    results = service.ingest()
    consolidated = None
    if any(result.rows for result in results if result.source != 'catalog'):
        consolidated = round(consolidation.consolidate().duration_ms, 1)
    return {
        'runs': [result.__dict__ for result in results],
        'calculation_ms': consolidated,
    }


@router.get('/ingestion/runs')
def ingestion_runs(
    service: Annotated[MarketDataIngestionService, Depends(composition.build_ingestion_service)],
) -> list[dict]:
    return service.runs()
