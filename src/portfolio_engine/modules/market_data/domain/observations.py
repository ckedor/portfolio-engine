"""What the market says, as the ingestion stores it: provider-free."""

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True, kw_only=True)
class Quote:
    """A session's close, in the asset's currency, as it traded."""

    asset_id: int
    date: date
    close: float
    source: str


@dataclass(frozen=True, kw_only=True)
class Split:
    """From `date` on, a holder has `factor` times the shares: 2 for a 1:2
    split, 0.1 for a 10:1 reverse split."""

    asset_id: int
    date: date
    type: str
    factor: float


@dataclass(frozen=True, kw_only=True)
class CashDistribution:
    """Dividends, interest on equity or a fund's income, per share, to whoever
    held the share at the end of `last_day_before`."""

    asset_id: int
    last_day_before: date
    label: str
    value_per_share: float
    payment_date: date | None


@dataclass(frozen=True, kw_only=True)
class IndexValue:
    """An index's variation in %, over its day (CDI) or month (IPCA)."""

    index_name: str
    date: date
    value: float
