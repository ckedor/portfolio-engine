"""Banco Central's SGS: time series by code, as JSON.

Free, official and without a key. Each row is `{"data": "dd/mm/yyyy",
"valor": "0.050788"}`: the value is text with a dot.
"""

from datetime import date

from portfolio_engine.infra.http import Transport

BASE_URL = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados'

CDI = 12
IPCA = 433
#: The dollar's selling rate (PTAX), in reais.
USD_BRL = 1


class BcbClient:
    def __init__(self, transport: Transport) -> None:
        self.transport = transport

    def get_series(self, code: int, *, start: date, end: date) -> list[dict[str, str]]:
        url = BASE_URL.format(code=code)
        response = self.transport.get(
            url,
            {'formato': 'json', 'dataInicial': f'{start:%d/%m/%Y}', 'dataFinal': f'{end:%d/%m/%Y}'},
        )
        response.raise_for_status(url)
        return response.json()
