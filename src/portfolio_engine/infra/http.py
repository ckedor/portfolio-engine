"""How the integrations reach a provider: a GET that answers bytes.

The clients build the provider's real URL and read its real response. What
carries the request is a `Transport`, so the same client runs against the
market snapshot in the repository (`market_snapshot.MarketSnapshot`) or, with
another transport, against the provider itself.
"""

import json
from dataclasses import dataclass
from typing import Any, Protocol


class IntegrationError(Exception):
    """A provider answered something other than what the client asked for."""


@dataclass(frozen=True)
class Response:
    status: int
    content: bytes

    def json(self) -> Any:
        return json.loads(self.content)

    def raise_for_status(self, url: str) -> None:
        if self.status >= 400:
            raise IntegrationError(f'{url} answered {self.status}')


class Transport(Protocol):
    def get(self, url: str, params: dict[str, Any] | None = None) -> Response: ...
