"""Yahoo Finance's chart: daily sessions of a listing, with its dividends and
splits, public and without a key.

The answer is `chart.result[0]`: `timestamp` (each session's open, epoch
seconds; `meta.gmtoffset` turns it into the exchange's day), the session's
`indicators.quote[0]` (`close` is restated for splits, not for dividends), and
`events.dividends` and `events.splits`, keyed by timestamp.
"""

from datetime import UTC, date, datetime, time, timedelta

from portfolio_engine.infra.http import IntegrationError, Transport

BASE_URL = 'https://query1.finance.yahoo.com/v8/finance/chart/{symbol}'


def _epoch(day: date) -> int:
    return int(datetime.combine(day, time(), UTC).timestamp())


class YahooClient:
    def __init__(self, transport: Transport) -> None:
        self.transport = transport

    def get_chart(self, symbol: str, *, start: date, end: date) -> dict:
        """Sessions and events from `start` to `end`, both inclusive."""
        url = BASE_URL.format(symbol=symbol.upper())
        response = self.transport.get(
            url,
            {
                'period1': _epoch(start),
                'period2': _epoch(end + timedelta(days=1)),
                'interval': '1d',
                'events': 'div,splits',
            },
        )
        response.raise_for_status(url)
        chart = response.json()['chart']
        if chart.get('error') or not chart.get('result'):
            raise IntegrationError(f'{url} answered {chart.get("error")}')
        return chart['result'][0]
