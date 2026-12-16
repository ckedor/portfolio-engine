"""The snapshot answers like the providers: same URLs, same queries, same shape."""

import base64
import json
from datetime import date

from portfolio_engine import config
from portfolio_engine.infra.integrations.b3_corporate_events_client import B3CorporateEventsClient
from portfolio_engine.infra.integrations.b3_cotahist_client import B3CotahistClient
from portfolio_engine.infra.integrations.bcb_client import CDI, BcbClient
from portfolio_engine.infra.integrations.binance_client import BinanceClient
from portfolio_engine.infra.market_snapshot import MarketSnapshot

snapshot = MarketSnapshot(config.MARKET_DIR)


def test_bcb_applies_both_dates_inclusive():
    rows = BcbClient(snapshot).get_series(CDI, start=date(2026, 10, 1), end=date(2026, 10, 5))
    assert [row['data'] for row in rows] == ['01/10/2026', '02/10/2026', '05/10/2026']
    assert rows[0]['valor'] == '0.050788'


def test_binance_pages_through_its_thousand_kline_limit():
    klines = BinanceClient(snapshot).get_daily_klines(
        'BTCUSDT', start=date(2022, 1, 1), end=date(2026, 11, 30)
    )
    days = [k[0] for k in klines]
    assert len(klines) > 1000
    assert days == sorted(set(days))
    assert all(b - a == 86_400_000 for a, b in zip(days, days[1:], strict=False))


def test_a_raw_binance_call_is_capped_at_its_limit():
    response = snapshot.get(
        'https://api.binance.com/api/v3/klines',
        {'symbol': 'ETHUSDT', 'interval': '1d', 'limit': 5000},
    )
    assert len(response.json()) == 1000


def test_cotahist_reads_only_the_tickers_asked():
    bars = B3CotahistClient(snapshot).get_file_bars('COTAHIST_A2024.ZIP', {'BBAS3'})
    assert {bar['ticker'] for bar in bars} == {'BBAS3'}
    assert bars[0]['date'] == date(2024, 1, 2)
    # Before the April split, a share traded around twice what it did after.
    before = next(b for b in bars if b['date'] == date(2024, 4, 15))['close']
    after = next(b for b in bars if b['date'] == date(2024, 4, 16))['close']
    assert 1.8 < before / after < 2.2


def test_an_unpublished_file_is_a_404_and_the_client_says_none():
    assert B3CotahistClient(snapshot).get_file_bars('COTAHIST_A1999.ZIP', {'PETR4'}) is None


def test_b3_pages_are_found_by_the_code_inside_the_request():
    page = B3CorporateEventsClient(snapshot).get_company('bbas')
    assert page['stockDividends'][0]['label'] == 'DESDOBRAMENTO'
    unknown = json.dumps({'issuingCompany': 'ZZZZ', 'language': 'pt-br'}).encode()
    response = snapshot.get(
        'https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/'
        'GetListedSupplementCompany/' + base64.b64encode(unknown).decode()
    )
    assert (response.status, response.content) == (200, b'')


def test_an_unknown_url_is_a_404():
    assert snapshot.get('https://example.com/prices').status == 404
