"""Builders: how each service is put together. Framework-free; every entrypoint
(the API, the command line) builds its services here."""

from portfolio_engine import config
from portfolio_engine.infra.db.connection import connect
from portfolio_engine.infra.db.schema import migrate
from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.infra.integrations.b3_corporate_events_client import (
    B3CorporateEventsClient,
)
from portfolio_engine.infra.integrations.b3_cotahist_client import B3CotahistClient
from portfolio_engine.infra.integrations.bcb_client import BcbClient
from portfolio_engine.infra.integrations.binance_client import BinanceClient
from portfolio_engine.infra.integrations.yahoo_client import YahooClient
from portfolio_engine.infra.live import LiveTransport
from portfolio_engine.infra.market_snapshot import MarketSnapshot
from portfolio_engine.modules.market_data.adapters.market_data_provider import (
    MarketDataProvider,
)
from portfolio_engine.modules.market_data.service.ingestion_service import (
    MarketDataIngestionService,
)
from portfolio_engine.modules.market_data.service.read_service import MarketDataReadService
from portfolio_engine.modules.portfolio.service.consolidation_service import (
    ConsolidationService,
)
from portfolio_engine.modules.portfolio.service.read_service import PortfolioReadService
from portfolio_engine.modules.portfolio.service.sample_trades_service import (
    SampleTradesService,
)
from portfolio_engine.modules.portfolio.service.trade_service import TradeService


def migrate_database() -> int:
    connection = connect(config.DATABASE_PATH)
    try:
        return migrate(connection)
    finally:
        connection.close()


def build_uow() -> UnitOfWork:
    return UnitOfWork(config.DATABASE_PATH)


def build_market_data_provider() -> MarketDataProvider:
    transport = (
        LiveTransport() if config.MARKET_SOURCE == 'live' else MarketSnapshot(config.MARKET_DIR)
    )
    return MarketDataProvider(
        bcb=BcbClient(transport),
        cotahist=B3CotahistClient(transport),
        b3_events=B3CorporateEventsClient(transport),
        yahoo=YahooClient(transport),
        binance=BinanceClient(transport),
        today=config.TODAY,
    )


def build_ingestion_service() -> MarketDataIngestionService:
    return MarketDataIngestionService(
        build_uow(), build_market_data_provider(), history_start=config.HISTORY_START
    )


def build_market_read_service() -> MarketDataReadService:
    return MarketDataReadService(build_uow())


def build_consolidation_service() -> ConsolidationService:
    return ConsolidationService(build_uow(), build_market_read_service(), today=config.TODAY)


def build_trade_service() -> TradeService:
    return TradeService(
        build_uow(),
        build_consolidation_service(),
        history_start=config.HISTORY_START,
        today=config.TODAY,
    )


def build_portfolio_read_service() -> PortfolioReadService:
    return PortfolioReadService(build_uow())


def build_sample_trades_service() -> SampleTradesService:
    return SampleTradesService(build_uow(), build_market_read_service())
