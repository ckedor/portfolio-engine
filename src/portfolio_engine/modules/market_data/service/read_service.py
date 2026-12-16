"""The stored market, as the calculations read it. Database only: no provider."""

from dataclasses import dataclass

import pandas as pd

from portfolio_engine.infra.db.unit_of_work import UnitOfWork
from portfolio_engine.modules.market_data.domain.assets import Asset
from portfolio_engine.modules.market_data.domain.observations import CashDistribution, Split


@dataclass(frozen=True, kw_only=True)
class MarketFacts:
    assets: dict[int, Asset]
    #: By asset: date, close (restated for splits) and raw_close, in the
    #: asset's currency.
    quotes: dict[int, pd.DataFrame]
    #: date, usd_brl, brl_usd.
    usd_brl: pd.DataFrame
    #: By index: date, close (the variation in %).
    indexes: dict[str, pd.DataFrame]
    splits: list[Split]
    distributions: list[CashDistribution]


class MarketDataReadService:
    def __init__(self, uow: UnitOfWork) -> None:
        self.uow = uow

    def assets(self) -> list[Asset]:
        with self.uow as uow:
            return uow.assets.list()

    def facts(self) -> MarketFacts:
        with self.uow as uow:
            assets = {asset.id: asset for asset in uow.assets.list()}
            quotes = pd.DataFrame(
                [dict(row) for row in uow.quotes.history()],
                columns=['asset_id', 'date', 'close', 'raw_close'],
            )
            usd_brl = pd.DataFrame(
                [dict(row) for row in uow.usd_brl.history()], columns=['date', 'usd_brl']
            )
            indexes = {
                name: pd.DataFrame(
                    [dict(row) for row in uow.indexes.history(name)], columns=['date', 'value']
                ).rename(columns={'value': 'close'})
                for name in ('CDI', 'IPCA')
            }
            splits = uow.events.splits()
            distributions = uow.events.distributions()

        quotes['date'] = pd.to_datetime(quotes['date'])
        usd_brl['date'] = pd.to_datetime(usd_brl['date'])
        usd_brl['brl_usd'] = 1 / usd_brl['usd_brl']
        for frame in indexes.values():
            frame['date'] = pd.to_datetime(frame['date'])
        return MarketFacts(
            assets=assets,
            quotes={
                int(asset_id): frame.drop(columns='asset_id').reset_index(drop=True)
                for asset_id, frame in quotes.groupby('asset_id')
            },
            usd_brl=usd_brl,
            indexes=indexes,
            splits=splits,
            distributions=distributions,
        )
