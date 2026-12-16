# Folio

A portfolio app over the real Brazilian and US market: it ingests prices,
rates and corporate events from the providers, stores them, consolidates a
portfolio's trades into daily positions and returns, and shows them.

The calculation code, the design system and the themes were extracted from a
personal portfolio app; the rest was written for this repository.

```
uv sync && uv run uvicorn portfolio_engine.entrypoints.http.app:app --port 8050
cd frontend && npm ci && npm run dev
```

On start the API migrates the database, ingests what is missing, writes the
sample trades into an empty portfolio and consolidates, synchronously. The same
steps run by hand: `uv run python -m portfolio_engine setup | migrate | ingest |
consolidate | report`. Tests: `uv run pytest`, and `npm test` in `frontend/`.

## The market

`market/` is the market as the providers published it, in each provider's own
format, from 2022 to 2026-11-30 (the app's today, `PORTFOLIO_TODAY`):

| Provider | What | Files |
|---|---|---|
| B3, COTAHIST | daily sessions of the B3 stocks, FIIs and ETFs | `b3/cotahist/*.ZIP`, only these tickers' lines |
| B3, listed companies and funds | splits and cash distributions | `b3/events/` |
| Banco Central, SGS | CDI (12), IPCA (433), USD/BRL PTAX (1) | `bcb/sgs/<code>.json` |
| Tiingo | US listings' daily prices | `tiingo/daily/<ticker>.json` |
| Binance | BTC and ETH daily klines, against USDT | `binance/klines/` |

The app has no internet. `infra/market_snapshot.py` stands in for it: it
answers each provider's real URL from those files and applies the query the
way the provider does (date ranges, Binance's page limit), so the integration
clients cannot tell it from the endpoint. Pointing them at the providers is a
different `Transport`. B3 publishes distributions for the last year only.

The trades are made up: a deterministic investor buying about monthly at the
sessions' real closes.

## Architecture

```
entrypoints/   http (FastAPI routers), cli, startup
composition/   builders: how each service is assembled
modules/
  market_data/ domain (assets, quotes, splits, distributions), adapters
               (providers -> domain), repositories, services (ingestion, reads)
  portfolio/   domain (the calculation), repositories, services
               (trades, consolidation, reads, sample trades)
infra/         db (SQLite, migrations, unit of work), http, market_snapshot,
               integrations (one client per provider)
```

Dependencies go `entrypoint -> service -> repository -> database`, and services
reach the database only through a `UnitOfWork`, one transaction per use case.

The main flow:

```
ingest:      provider client -> adapter -> domain observations -> quote, usd_brl,
             index_history, corporate_event, cash_distribution (+ ingestion_run)
consolidate: stored market + trades -> calculation -> position_daily,
             return_series (+ consolidation)
read:        API -> the consolidated tables only
```

- Ingestion is incremental (from the day after the last one stored) and each
  source is its own transaction with the run that records it: a failing
  provider leaves no rows and a failed run, and the others still land.
- B3 closes are stored as traded (`raw_close`) and restated for later splits
  (`close`); a new split restates the history already stored.
- Every trade edit is validated (no asset is ever sold below zero, splits
  included), saved, and consolidated before the answer. A consolidation
  recalculates everything from the first trade.
