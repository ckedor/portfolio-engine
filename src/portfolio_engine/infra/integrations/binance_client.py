"""Binance's spot klines: a coin against tether, a candle per interval.

Public and without a key. A kline is a list: open time (ms), open, high, low,
close, volume, close time, ...; prices are text. A call returns at most a
thousand, so a long window takes several.
"""

from datetime import UTC, date, datetime, time

from portfolio_engine.infra.http import Transport

URL = 'https://api.binance.com/api/v3/klines'
PAGE = 1000
DAY_MS = 86_400_000


class BinanceClient:
    def __init__(self, transport: Transport) -> None:
        self.transport = transport

    def get_daily_klines(self, symbol: str, *, start: date, end: date) -> list[list]:
        since = int(datetime.combine(start, time(), UTC).timestamp() * 1000)
        until = int(datetime.combine(end, time.max, UTC).timestamp() * 1000)
        klines: list[list] = []
        while since <= until:
            response = self.transport.get(
                URL,
                {
                    'symbol': symbol,
                    'interval': '1d',
                    'startTime': since,
                    'endTime': until,
                    'limit': PAGE,
                },
            )
            response.raise_for_status(URL)
            page = response.json()
            klines += page
            if len(page) < PAGE:
                break
            since = page[-1][0] + DAY_MS
        return klines
