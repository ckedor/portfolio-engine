"""The consolidated portfolio, as the screens read it. Selects only."""

from datetime import date

import pandas as pd

from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.modules.portfolio.service.consolidation_service import (
    CATEGORY_SCOPE,
    PORTFOLIO_SCOPE,
)

QUANTITY_TOLERANCE = 1e-6


def _cagr(first: str, last: str, acc_return: float) -> float:
    days = (date.fromisoformat(last) - date.fromisoformat(first)).days
    return (1 + acc_return) ** (365.25 / days) - 1 if days else 0.0


class PortfolioReadService:
    def __init__(self, uow: UnitOfWork) -> None:
        self.uow = uow

    def overview(self) -> dict:
        with self.uow as uow:
            assets = {asset.id: asset for asset in uow.assets.list()}
            stamp = uow.consolidated.last_stamp()
            daily = uow.consolidated.series(PORTFOLIO_SCOPE)
            categories = {
                key: uow.consolidated.series(CATEGORY_SCOPE, key)
                for key in uow.consolidated.scope_keys(CATEGORY_SCOPE)
            }
            last_positions = uow.consolidated.last_positions()
            trades = uow.trades.list()
            cdi = {row['date']: row['value'] for row in uow.indexes.history('CDI')}

        last_day = daily[-1]['date']
        positions = []
        for row in last_positions:
            if row['date'] != last_day or row['quantity'] <= QUANTITY_TOLERANCE:
                continue  # sold
            asset = assets[row['asset_id']]
            positions.append(
                {
                    'asset_id': asset.id,
                    'ticker': asset.ticker,
                    'name': asset.name,
                    'category': asset.category,
                    'quantity': row['quantity'],
                    'average_price': row['average_price'],
                    'price': row['price'],
                    'value': row['quantity'] * row['price'],
                    'total_invested': row['total_invested'],
                    'dividends': row['dividends'],
                    'acc_return': row['acc_return'],
                    'twelve_months_return': row['twelve_months_return'],
                    'cagr': row['cagr'],
                }
            )

        # What was put in, net of sales, at the traded prices, up to each day.
        flows: dict[str, float] = {}
        contributions: dict[str, float] = {}
        for trade in trades:
            amount = trade.quantity * trade.price
            flows[trade.day.isoformat()] = flows.get(trade.day.isoformat(), 0.0) + amount
            month = trade.day.strftime('%Y-%m')
            contributions[month] = contributions.get(month, 0.0) + amount
        invested, pending = 0.0, sorted(flows.items())
        portfolio = []
        for row in daily:
            while pending and pending[0][0] <= row['date']:
                invested += pending.pop(0)[1]
            portfolio.append(
                {
                    'date': row['date'],
                    'value': round(row['value'], 2),
                    'acc_return': row['acc_return'],
                    'invested': round(invested, 2),
                }
            )

        cdi_curve, acc = [], 1.0
        for row in daily:
            acc *= 1 + cdi.get(row['date'], 0.0) / 100
            cdi_curve.append({'date': row['date'], 'acc_return': acc - 1})
        first_day = daily[0]['date']
        held = {position['category'] for position in positions}

        return {
            'as_of': last_day,
            'calculation_ms': round(stamp['duration_ms'], 1) if stamp else None,
            'value': sum(position['value'] for position in positions),
            'cagr': _cagr(first_day, last_day, daily[-1]['acc_return']),
            'cdi_cagr': _cagr(first_day, last_day, cdi_curve[-1]['acc_return']),
            'positions': sorted(positions, key=lambda position: -position['value']),
            'portfolio': portfolio,
            # Every month from the first trade, those with nothing put in too.
            'contributions': [
                {'month': month, 'amount': round(contributions.get(month, 0.0), 2)}
                for month in pd.period_range(min(contributions), last_day[:7], freq='M').astype(str)
            ],
            'cdi': cdi_curve,
            'categories': [
                {
                    'name': name,
                    'cagr': _cagr(rows[0]['date'], rows[-1]['date'], rows[-1]['acc_return']),
                    'series': [
                        {
                            'date': r['date'],
                            'value': round(r['value'], 2),
                            'acc_return': r['acc_return'],
                        }
                        for r in rows
                    ],
                }
                for name, rows in categories.items()
                if name in held
            ],
        }
