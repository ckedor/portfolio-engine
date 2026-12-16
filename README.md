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
consolidate | report`, or from the Operations screen. Tests: `uv run pytest`, and `npm test` in `frontend/`.

## The market

`market/` is the market as the providers published it, their own responses,
from 2022 to 2026-11-30 (the app's today, `PORTFOLIO_TODAY`). Every provider is
public and needs no key:

| Provider | What | Files |
|---|---|---|
| B3, COTAHIST | daily sessions of the B3 stocks, FIIs and ETFs | `b3/cotahist/*.ZIP`, only these tickers' lines |
| B3, listed companies and funds | splits and cash distributions, per share class | `b3/events/` |
| Banco Central, SGS | CDI (12), IPCA (433), USD/BRL PTAX (1) | `bcb/sgs/<code>.json` |
| Yahoo Finance, chart | VOO and AAPL: daily prices, dividends and splits | `yahoo/chart/<symbol>.json` |
| Binance | BTC and ETH daily klines, against USDT | `binance/klines/` |

The integration clients build each provider's real URL and read its real
answer through a `Transport`. By default that is `infra/market_snapshot.py`,
which answers those URLs from the files and applies the query the way the
provider does (date ranges, Binance's page limit, BCB's monthly series), so a
client cannot tell it from the endpoint. With `MARKET_SOURCE=live` it is
`infra/live.py`, the providers themselves; the same ingestion then stores the
same rows. B3 publishes distributions for the last year only, and Yahoo dates
a dividend by its ex-date.

The trades are made up, from a seed, at the sessions' real closes: a starting
portfolio, a contribution most months (some skipped, some larger) and now and
then a rebalance.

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
