"""B3's listed-securities pages: the corporate events and payments of a code.

Free, official and without a key: the JSON behind the "Eventos corporativos"
tab of each company and fund at b3.com.br. The request is the path itself, a
base64 of a small JSON object. What comes back is B3's text, as published:
decimals with a comma, dates as dd/mm/yyyy.
"""

import base64
import json
from typing import Any

from portfolio_engine.infra.http import Transport

BASE_URL = 'https://sistemaswebb3-listados.b3.com.br'


def _encoded(params: dict) -> str:
    return base64.b64encode(json.dumps(params).encode()).decode()


class B3CorporateEventsClient:
    def __init__(self, transport: Transport) -> None:
        self.transport = transport

    def get_company(self, code: str) -> dict[str, Any] | None:
        """A company's page: `stockDividends` (splits, reverse splits, bonus
        issues) and `cashDividends`, among the rest."""
        payload = self._get(
            '/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/'
            + _encoded({'issuingCompany': code.upper(), 'language': 'pt-br'})
        )
        if isinstance(payload, list):
            return payload[0] if payload else None
        return payload

    def get_fund(self, code: str) -> dict[str, Any] | None:
        """A listed fund's page, in the same shape as a company's."""
        return self._get(
            '/fundsProxy/fundsCall/GetListedSupplementFunds/'
            + _encoded({'identifierFund': code.upper(), 'typeFund': 7})
        )

    def _get(self, path: str) -> Any:
        response = self.transport.get(BASE_URL + path)
        response.raise_for_status(BASE_URL + path)
        # An unknown code is an empty body, not an error.
        return response.json() if response.content else None
