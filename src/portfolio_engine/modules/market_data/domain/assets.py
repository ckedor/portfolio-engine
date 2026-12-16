"""The assets the app knows, and where each one's prices come from."""

from dataclasses import dataclass
from enum import StrEnum

from portfolio_engine.core.constants import ASSET_FIXED_INCOME_TYPE, ASSET_TYPE, CURRENCY


class QuoteSource(StrEnum):
    """Who prices an asset. Fixed income has none: it is priced from its index."""

    B3 = 'b3_cotahist'
    YAHOO = 'yahoo'
    BINANCE = 'binance'


@dataclass(frozen=True, kw_only=True)
class Asset:
    id: int
    ticker: str
    name: str
    type_id: int
    category: str = 'Other'
    currency: int = CURRENCY.BRL
    exchange_code: str | None = None
    quote_source: QuoteSource | None = None
    #: The asset's name at its provider, when it is not the ticker.
    provider_symbol: str | None = None
    #: B3 assets: the share class, to tell this asset's events from its siblings'.
    isin: str | None = None
    #: Fixed income only: how it is priced, its rate, and the index it follows.
    fixed_income_type_id: int | None = None
    fee: float = 0.0
    index: str | None = None

    @property
    def is_foreign(self) -> bool:
        return self.currency == CURRENCY.USD


STOCKS, FUNDS, ETFS = 'Stocks', 'Real Estate', 'ETFs'
ABROAD, CRYPTO, FIXED = 'International', 'Crypto', 'Fixed Income'

_B3 = {'exchange_code': 'B3', 'quote_source': QuoteSource.B3}
_US = {'currency': CURRENCY.USD, 'category': ABROAD, 'quote_source': QuoteSource.YAHOO}
_COIN = {
    'type_id': ASSET_TYPE.CRIPTO,
    'currency': CURRENCY.USD,
    'category': CRYPTO,
    'quote_source': QuoteSource.BINANCE,
}
_CDI = {'fixed_income_type_id': ASSET_FIXED_INCOME_TYPE.PERC_INDEX, 'index': 'CDI'}

#: The registered assets. Prices, events and distributions come from the
#: providers; this is only what each asset is.
CATALOG: list[Asset] = [
    Asset(id=1, ticker='PETR4', isin='BRPETRACNPR6', name='Petrobras PN', type_id=ASSET_TYPE.STOCK, category=STOCKS, **_B3),
    Asset(id=2, ticker='VALE3', isin='BRVALEACNOR0', name='Vale ON', type_id=ASSET_TYPE.STOCK, category=STOCKS, **_B3),
    Asset(id=3, ticker='ITUB4', isin='BRITUBACNPR1', name='Itaú Unibanco PN', type_id=ASSET_TYPE.STOCK, category=STOCKS, **_B3),
    Asset(id=4, ticker='WEGE3', isin='BRWEGEACNOR0', name='WEG ON', type_id=ASSET_TYPE.STOCK, category=STOCKS, **_B3),
    Asset(id=5, ticker='BBAS3', isin='BRBBASACNOR3', name='Banco do Brasil ON', type_id=ASSET_TYPE.STOCK, category=STOCKS, **_B3),
    Asset(id=6, ticker='HGLG11', isin='BRHGLGCTF004', name='Pátria Log FII', type_id=ASSET_TYPE.FII, category=FUNDS, **_B3),
    Asset(id=7, ticker='KNRI11', isin='BRKNRICTF007', name='Kinea Renda Imobiliária FII', type_id=ASSET_TYPE.FII, category=FUNDS, **_B3),
    Asset(id=8, ticker='MXRF11', isin='BRMXRFCTF008', name='Maxi Renda FII', type_id=ASSET_TYPE.FII, category=FUNDS, **_B3),
    Asset(id=9, ticker='BOVA11', isin='BRBOVACTF003', name='iShares Ibovespa', type_id=ASSET_TYPE.ETF, category=ETFS, **_B3),
    Asset(id=10, ticker='IVVB11', isin='BRIVVBCTF000', name='iShares S&P 500 (BRL)', type_id=ASSET_TYPE.ETF, category=ETFS, **_B3),
    Asset(id=11, ticker='VOO', name='Vanguard S&P 500 ETF', type_id=ASSET_TYPE.ETF, exchange_code='NYSE', provider_symbol='VOO', **_US),
    Asset(id=12, ticker='AAPL', name='Apple', type_id=ASSET_TYPE.STOCK, exchange_code='NASDAQ', provider_symbol='AAPL', **_US),
    Asset(id=14, ticker='BTC', name='Bitcoin', provider_symbol='BTCUSDT', **_COIN),
    Asset(id=15, ticker='ETH', name='Ethereum', provider_symbol='ETHUSDT', **_COIN),
    Asset(id=16, ticker='CDB 110% CDI', name='CDB Banco Alfa', type_id=ASSET_TYPE.CDB, category=FIXED, fee=1.10, **_CDI),
    Asset(id=17, ticker='LCA 95% CDI', name='LCA Banco Beta', type_id=ASSET_TYPE.LCA, category=FIXED, fee=0.95, **_CDI),
]  # fmt: skip
