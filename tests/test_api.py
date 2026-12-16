"""The app's API: an edit recalculates, a refused edit changes nothing."""

import sqlite3

import pytest
from fastapi.testclient import TestClient

from portfolio_engine.entrypoints.http.app import app


@pytest.fixture
def client(database):
    with TestClient(app) as client:
        yield client


BUY = {'asset_id': 1, 'day': '2026-11-03', 'side': 'buy', 'quantity': 10, 'price': 100, 'fees': 5}


def test_the_overview_is_worth_the_sum_of_its_positions(client):
    overview = client.get('/api/overview').json()
    assert overview['value'] == pytest.approx(sum(p['value'] for p in overview['positions']))
    assert overview['portfolio'][-1]['value'] == pytest.approx(overview['value'], abs=0.01)


def test_a_new_trade_changes_the_position_and_is_saved(client, database):
    def quantity():
        positions = client.get('/api/overview').json()['positions']
        return next(p['quantity'] for p in positions if p['asset_id'] == 1)

    before = quantity()
    created = client.post('/api/trades', json=BUY)
    assert created.status_code == 201
    assert created.json()['calculation_ms'] > 0
    assert quantity() == pytest.approx(before + 10)

    with sqlite3.connect(database) as db:
        saved = db.execute('SELECT quantity FROM trade WHERE id = ?', [created.json()['id']])
        assert saved.fetchone() == (10.0,)

    assert client.delete(f'/api/trades/{created.json()["id"]}').status_code == 200
    assert quantity() == pytest.approx(before)


def test_a_foreign_trade_is_priced_in_dollars(client):
    created = client.post('/api/trades', json={**BUY, 'asset_id': 11}).json()
    rows = client.get('/api/trades').json()['trades']
    row = next(row for row in rows if row['id'] == created['id'])
    assert (row['currency'], row['price']) == ('USD', 100)
    assert row['total_brl'] > 1000


@pytest.mark.parametrize(
    'change',
    [
        {'side': 'sell', 'quantity': 1_000_000},
        {'day': '2030-01-01'},
        {'day': '1999-01-01'},
        {'asset_id': 999},
        {'quantity': 0},
        {'price': -1},
    ],
)
def test_a_refused_trade_changes_nothing(client, change):
    before = client.get('/api/trades').json()['trades']
    assert client.post('/api/trades', json={**BUY, **change}).status_code == 422
    assert client.get('/api/trades').json()['trades'] == before


def test_deleting_the_buy_behind_a_sale_is_refused(client):
    trades = client.get('/api/trades').json()['trades']
    sold = next(row['asset_id'] for row in trades if row['side'] == 'sell')
    buys = [row for row in trades if row['asset_id'] == sold and row['side'] == 'buy']
    for row in reversed(buys):  # the oldest first
        response = client.delete(f'/api/trades/{row["id"]}')
        if response.status_code == 422:
            assert 'sells more than is held' in response.json()['detail']
            return
    pytest.fail('every buy could be deleted, sales included')


def test_a_manual_ingestion_on_a_current_database_brings_nothing(client):
    answer = client.post('/api/ingestion').json()
    assert all(run['status'] == 'ok' for run in answer['runs'])
    assert answer['calculation_ms'] is None
    assert client.get('/api/ingestion/runs').json()[0]['status'] == 'ok'


def test_a_recalculation_on_demand_is_stamped(client):
    before = client.get('/api/operations').json()
    assert before['current'] and before['today'] == before['consolidation']['as_of']
    answer = client.post('/api/consolidation').json()
    assert answer['trades'] == len(client.get('/api/trades').json()['trades'])
    after = client.get('/api/operations').json()['consolidation']
    assert after['id'] == before['consolidation']['id'] + 1
    assert after['duration_ms'] == pytest.approx(answer['calculation_ms'], abs=0.1)


def test_every_month_has_a_contribution_even_when_nothing_went_in(client):
    months = [row['month'] for row in client.get('/api/overview').json()['contributions']]
    assert months[0] == '2022-01' and months[-1] == '2026-11'
    assert len(months) == 59
