"""Tiingo's end-of-day prices for US listings.

Each row has the session's `date` (ISO, midnight UTC), `open`, `high`, `low`,
`close` and `volume` as traded, and `adjClose`, restated for splits and
dividends.
"""

from datetime import date

from portfolio_engine.infra.http import Transport

BASE_URL = 'https://api.tiingo.com/tiingo/daily/{ticker}/prices'


class TiingoClient:
    def __init__(self, transport: Transport) -> None:
        self.transport = transport

    def get_prices(self, ticker: str, *, start: date, end: date) -> list[dict]:
        url = BASE_URL.format(ticker=ticker.lower())
        response = self.transport.get(
            url, {'startDate': start.isoformat(), 'endDate': end.isoformat(), 'format': 'json'}
        )
        response.raise_for_status(url)
        return response.json()
