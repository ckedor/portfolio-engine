"""The HTTP API. It reads the consolidated tables; a trade it writes is
consolidated before the answer."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from portfolio_engine.entrypoints.http import market_data, operations, portfolio
from portfolio_engine.entrypoints.startup import prepare


@asynccontextmanager
async def lifespan(_: FastAPI):
    logging.basicConfig(level=logging.INFO)
    prepare()
    yield


app = FastAPI(title='Folio', lifespan=lifespan)
app.include_router(portfolio.router, prefix='/api')
app.include_router(market_data.router, prefix='/api')
app.include_router(operations.router, prefix='/api')
