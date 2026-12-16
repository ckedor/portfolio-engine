"""Where the app keeps its data, and what day it is."""

import os
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

#: The SQLite database: market data, trades and the consolidated reads.
DATABASE_PATH = Path(os.environ.get('PORTFOLIO_DB', ROOT / 'data' / 'portfolio.db'))

#: The providers' files: what the integrations read instead of the internet.
MARKET_DIR = Path(os.environ.get('MARKET_DIR', ROOT / 'market'))

#: Where the integrations read the market: `files` (the snapshot in `market/`)
#: or `live` (the providers themselves, for a machine with internet).
MARKET_SOURCE = os.environ.get('MARKET_SOURCE', 'files')

#: The app's today. The market files end here, so the app's clock does too.
TODAY = date.fromisoformat(os.environ.get('PORTFOLIO_TODAY', '2026-11-30'))

#: How far back the history goes.
HISTORY_START = date(2022, 1, 1)
