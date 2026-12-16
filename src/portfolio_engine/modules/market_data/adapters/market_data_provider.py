"""The providers, read into the domain's terms.

The clients speak each provider's language (B3's comma decimals, BCB's
dd/mm/yyyy, Yahoo's timestamps, Binance's lists); this adapter is the only place that knows it.
What leaves here is a `Quote`, a `Split`, a `CashDistribution` or an
`IndexValue`, and none of them says where it came from beyond `source`.
"""

from collections.abc import Iterable
from datetime import UTC, date, datetime, timedelta

from portfolio_engine.core.constants import ASSET_TYPE
from portfolio_engine.infra.integrations import bcb_client
from portfolio_engine.infra.integrations.b3_corporate_events_client import (
    B3CorporateEventsClient,
)
from portfolio_engine.infra.integrations.b3_cotahist_client import B3CotahistClient
from portfolio_engine.infra.integrations.bcb_client import BcbClient
from portfolio_engine.infra.integrations.binance_client import BinanceClient
from portfolio_engine.infra.integrations.yahoo_client import YahooClient
from portfolio_engine.modules.market_data.domain.assets import Asset, QuoteSource
from portfolio_engine.modules.market_data.domain.observations import (
    CashDistribution,
    IndexValue,
    Quote,
    Split,
)

#: How many shares one becomes, from B3's factor (a percentage for splits and
#: bonus issues, a ratio for reverse splits).
SPLIT_RATIOS = {
    'DESDOBRAMENTO': lambda factor: 1 + factor / 100,
    'BONIFICACAO': lambda factor: 1 + factor / 100,
    'GRUPAMENTO': lambda factor: factor,
}

INDEX_SERIES = {'CDI': bcb_client.CDI, 'IPCA': bcb_client.IPCA}


def _b3_decimal(text: str | None) -> float | None:
    if not text:
        return None
    return float(text.replace('.', '').replace(',', '.'))


def _b3_date(text: str | None) -> date | None:
    if not text:
        return None
    return datetime.strptime(text, '%d/%m/%Y').date()


def _yahoo_date(timestamp: int, chart: dict) -> date:
    """The exchange's day of a Yahoo timestamp."""
    return datetime.fromtimestamp(timestamp + chart['meta']['gmtoffset'], UTC).date()


def _previous_weekday(day: date) -> date:
    day -= timedelta(days=1)
    while day.weekday() >= 5:
        day -= timedelta(days=1)
    return day


def _next_weekday(day: date) -> date:
    day += timedelta(days=1)
    while day.weekday() >= 5:
        day += timedelta(days=1)
    return day


class MarketDataProvider:
    def __init__(
        self,
        *,
        bcb: BcbClient,
        cotahist: B3CotahistClient,
        b3_events: B3CorporateEventsClient,
        yahoo: YahooClient,
        binance: BinanceClient,
        today: date,
    ) -> None:
        self.bcb = bcb
        self.cotahist = cotahist
        self.b3_events = b3_events
        self.yahoo = yahoo
        self.binance = binance
        self.today = today

    # --- Quotes

    def get_b3_quotes(self, assets: Iterable[Asset], *, start: date) -> list[Quote]:
        """Every session of `assets` from `start` to today, reading each of
        B3's files once for all of them."""
        by_ticker = {asset.ticker: asset for asset in assets}
        if not by_ticker or start > self.today:
            return []
        names = [f'COTAHIST_A{year}.ZIP' for year in range(start.year, self.today.year)]
        first_month = start.month if start.year == self.today.year else 1
        names += [
            f'COTAHIST_M{month:02d}{self.today.year}.ZIP'
            for month in range(first_month, self.today.month + 1)
        ]
        quotes = []
        for name in names:
            # A month B3 has not closed yet is not published.
            for bar in self.cotahist.get_file_bars(name, set(by_ticker)) or []:
                if start <= bar['date'] <= self.today:
                    quotes.append(
                        Quote(
                            asset_id=by_ticker[bar['ticker']].id,
                            date=bar['date'],
                            close=bar['close'],
                            source=QuoteSource.B3,
                        )
                    )
        return quotes

    def get_quotes(self, asset: Asset, *, start: date) -> list[Quote]:
        """One asset's closes from `start` to today, from its own provider."""
        if start > self.today:
            return []
        symbol = asset.provider_symbol or asset.ticker
        if asset.quote_source == QuoteSource.YAHOO:
            chart = self.yahoo.get_chart(symbol, start=start, end=self.today)
            closes = chart['indicators']['quote'][0]['close']
            return [
                Quote(
                    asset_id=asset.id,
                    date=_yahoo_date(ts, chart),
                    close=float(close),
                    source=QuoteSource.YAHOO,
                )
                # A session Yahoo has no close for comes as null.
                for ts, close in zip(chart['timestamp'], closes, strict=True)
                if close is not None
            ]
        if asset.quote_source == QuoteSource.BINANCE:
            klines = self.binance.get_daily_klines(symbol, start=start, end=self.today)
            return [
                Quote(
                    asset_id=asset.id,
                    date=datetime.fromtimestamp(kline[0] / 1000, UTC).date(),
                    close=float(kline[4]),
                    source=QuoteSource.BINANCE,
                )
                for kline in klines
            ]
        raise ValueError(f'{asset.ticker} is not priced one by one: {asset.quote_source}')

    # --- Corporate events

    def get_corporate_events(
        self, asset: Asset, *, start: date
    ) -> tuple[list[Split], list[CashDistribution]]:
        """An asset's splits and cash distributions: for a B3 asset, what its
        page lists; for a US listing, Yahoo's events from `start` to today."""
        if asset.quote_source == QuoteSource.YAHOO:
            return self._yahoo_events(asset, start=start)
        code = asset.ticker[:4]
        if asset.type_id == ASSET_TYPE.STOCK:
            page = self.b3_events.get_company(code)
        else:
            page = self.b3_events.get_fund(code)
        if not page:
            return [], []

        def ours(items: list[dict] | None) -> list[dict]:
            # Each event comes once per share class, and the page goes back
            # decades and forward to what was announced after the app's today.
            return [
                item
                for item in items or []
                if item.get('isinCode') in (None, asset.isin)
                and start <= (_b3_date(item.get('lastDatePrior')) or date.min) <= self.today
            ]

        # Two events of a kind on one day (bonus issues of 20% and 30%) are
        # one, of both factors.
        splits: dict[tuple[date, str], Split] = {}
        for item in ours(page.get('stockDividends')):
            label = str(item.get('label', '')).strip()
            ratio_of = SPLIT_RATIOS.get(label)
            last_day = _b3_date(item.get('lastDatePrior'))
            factor = _b3_decimal(item.get('factor'))
            if ratio_of is None or last_day is None or factor is None:
                continue
            day = _next_weekday(last_day)
            earlier = splits.get((day, label))
            splits[day, label] = Split(
                asset_id=asset.id,
                date=day,
                type=label,
                factor=ratio_of(factor) * (earlier.factor if earlier else 1),
            )

        distributions = []
        for item in ours(page.get('cashDividends')):
            value = _b3_decimal(item.get('rate'))
            last_day = _b3_date(item.get('lastDatePrior'))
            if value is None or last_day is None or not item.get('label'):
                continue
            distributions.append(
                CashDistribution(
                    asset_id=asset.id,
                    last_day_before=last_day,
                    label=str(item['label']).strip(),
                    value_per_share=value,
                    payment_date=_b3_date(item.get('paymentDate')),
                )
            )
        return sorted(splits.values(), key=lambda s: s.date), distributions

    def _yahoo_events(
        self, asset: Asset, *, start: date
    ) -> tuple[list[Split], list[CashDistribution]]:
        chart = self.yahoo.get_chart(
            asset.provider_symbol or asset.ticker, start=start, end=self.today
        )
        events = chart.get('events', {})
        splits = [
            Split(
                asset_id=asset.id,
                date=_yahoo_date(item['date'], chart),
                type='SPLIT',
                factor=item['numerator'] / item['denominator'],
            )
            for item in events.get('splits', {}).values()
        ]
        # Yahoo dates a dividend by its ex-date and does not say when it pays:
        # the holder is whoever held the session before, and the payment is
        # counted on the ex-date.
        distributions = []
        for item in events.get('dividends', {}).values():
            ex_date = _yahoo_date(item['date'], chart)
            distributions.append(
                CashDistribution(
                    asset_id=asset.id,
                    last_day_before=_previous_weekday(ex_date),
                    label='DIVIDENDO',
                    value_per_share=float(item['amount']),
                    payment_date=ex_date,
                )
            )
        return sorted(splits, key=lambda s: s.date), distributions

    # --- Currency and indexes

    def get_usd_brl(self, *, start: date) -> list[tuple[date, float]]:
        if start > self.today:
            return []
        rows = self.bcb.get_series(bcb_client.USD_BRL, start=start, end=self.today)
        return [(_b3_date(row['data']), float(row['valor'])) for row in rows]

    def get_index(self, name: str, *, start: date) -> list[IndexValue]:
        if start > self.today:
            return []
        rows = self.bcb.get_series(INDEX_SERIES[name], start=start, end=self.today)
        return [
            IndexValue(index_name=name, date=_b3_date(row['data']), value=float(row['valor']))
            for row in rows
        ]
