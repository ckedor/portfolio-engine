"""What runs behind the screens: the consolidation and the ingestion, their
state, and a way to run them by hand."""

from typing import Annotated

from fastapi import APIRouter, Depends

from portfolio_engine import composition, config
from portfolio_engine.modules.market_data.service.ingestion_service import (
    MarketDataIngestionService,
)
from portfolio_engine.modules.portfolio.service.consolidation_service import (
    ConsolidationService,
)

router = APIRouter(tags=['operations'])

ConsolidationDep = Annotated[ConsolidationService, Depends(composition.build_consolidation_service)]


@router.get('/operations')
def operations(
    consolidation: ConsolidationDep,
    ingestion: Annotated[MarketDataIngestionService, Depends(composition.build_ingestion_service)],
) -> dict:
    stamp = consolidation.last()
    return {
        'today': config.TODAY.isoformat(),
        'market_source': config.MARKET_SOURCE,
        'consolidation': stamp,
        'current': consolidation.is_current(),
        'runs': ingestion.runs(),
    }


@router.post('/consolidation')
def consolidate(consolidation: ConsolidationDep) -> dict:
    """Recalculate every position and return from the first trade."""
    result = consolidation.consolidate()
    return {'trades': result.trades, 'calculation_ms': round(result.duration_ms, 1)}
