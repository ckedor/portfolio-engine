"""The providers, answered from the files in `market/`.

The app has no internet: the history it knows is a snapshot of what each
provider published, kept in the provider's own format. This transport answers
each provider's URL from those files and applies the query the way the
provider does (dates, page size), so a client cannot tell it from the real
endpoint. A URL it does not know, or a file the snapshot lacks, is a 404.
"""

import base64
import json
import re
from collections.abc import Callable
from datetime import date, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from portfolio_engine.infra.http import Response

NOT_FOUND = Response(404, b'')

Handler = Callable[[re.Match[str], dict[str, Any]], Response]


class MarketSnapshot:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.routes: list[tuple[str, re.Pattern[str], Handler]] = [
            ('api.bcb.gov.br', re.compile(r'/dados/serie/bcdata\.sgs\.(\d+)/dados'), self._bcb_sgs),
            ('bvmf.bmfbovespa.com.br', re.compile(r'/InstDados/SerHist/(COTAHIST_\w+\.ZIP)'), self._file('b3/cotahist')),
            (
                'sistemaswebb3-listados.b3.com.br',
                re.compile(r'/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/(.+)'),
                self._b3_page('companies', 'issuingCompany'),
            ),
            (
                'sistemaswebb3-listados.b3.com.br',
                re.compile(r'/fundsProxy/fundsCall/GetListedSupplementFunds/(.+)'),
                self._b3_page('funds', 'identifierFund'),
            ),
            ('query1.finance.yahoo.com', re.compile(r'/v8/finance/chart/([\w.^=-]+)'), self._yahoo),
            ('api.binance.com', re.compile(r'/api/v3/klines'), self._binance),
        ]  # fmt: skip

    def get(self, url: str, params: dict[str, Any] | None = None) -> Response:
        parts = urlsplit(url)
        for host, pattern, handler in self.routes:
            match = pattern.fullmatch(parts.path)
            if parts.hostname == host and match:
                return handler(match, params or {})
        return NOT_FOUND

    def _read(self, relative: str) -> bytes | None:
        path = self.root / relative
        return path.read_bytes() if path.is_file() else None

    def _file(self, folder: str) -> Handler:
        def handler(match: re.Match[str], params: dict[str, Any]) -> Response:
            content = self._read(f'{folder}/{match[1]}')
            return NOT_FOUND if content is None else Response(200, content)

        return handler

    def _bcb_sgs(self, match: re.Match[str], params: dict[str, Any]) -> Response:
        """`dataInicial` and `dataFinal`, dd/mm/yyyy, both inclusive. A monthly
        series (dated the 1st) also answers with the month `dataInicial` falls in."""
        content = self._read(f'bcb/sgs/{match[1]}.json')
        if content is None:
            return NOT_FOUND

        def day(text: str) -> date:
            return datetime.strptime(text, '%d/%m/%Y').date()

        start = day(params['dataInicial']) if 'dataInicial' in params else date.min
        end = day(params['dataFinal']) if 'dataFinal' in params else date.max
        rows = json.loads(content)
        if all(row['data'].startswith('01/') for row in rows):
            start = start.replace(day=1)
        rows = [row for row in rows if start <= day(row['data']) <= end]
        return Response(200, json.dumps(rows).encode())

    def _b3_page(self, folder: str, key: str) -> Handler:
        """The request is a base64 JSON object; the code is one of its keys."""

        def handler(match: re.Match[str], params: dict[str, Any]) -> Response:
            try:
                code = json.loads(base64.b64decode(match[1]))[key]
            except (ValueError, KeyError, TypeError):
                return Response(400, b'')
            content = self._read(f'b3/events/{folder}/{str(code).upper()}.json')
            # B3 answers an unknown code with an empty body.
            return Response(200, content or b'')

        return handler

    def _yahoo(self, match: re.Match[str], params: dict[str, Any]) -> Response:
        """`period1` (inclusive) and `period2` (exclusive), epoch seconds,
        cut both the sessions and the events."""
        content = self._read(f'yahoo/chart/{match[1].upper()}.json')
        if content is None:
            error = {'code': 'Not Found', 'description': 'No data found, symbol may be delisted'}
            return Response(404, json.dumps({'chart': {'result': None, 'error': error}}).encode())
        start = int(params.get('period1', 0))
        end = int(params.get('period2', 2**63))
        chart = json.loads(content)
        result = chart['chart']['result'][0]
        keep = [i for i, ts in enumerate(result['timestamp']) if start <= ts < end]
        result['timestamp'] = [result['timestamp'][i] for i in keep]
        for group in result['indicators'].values():
            for series in group:
                for name, values in series.items():
                    series[name] = [values[i] for i in keep]
        events = result.get('events', {})
        for kind, items in events.items():
            events[kind] = {k: v for k, v in items.items() if start <= int(k) < end}
        return Response(200, json.dumps(chart).encode())

    def _binance(self, match: re.Match[str], params: dict[str, Any]) -> Response:
        """`symbol`, `interval`, `startTime` and `endTime` in ms, and at most
        `limit` klines (500 by default, 1000 at most), oldest first."""
        content = self._read(f'binance/klines/{params.get("symbol")}-{params.get("interval")}.json')
        if content is None:
            return Response(400, b'{"code":-1121,"msg":"Invalid symbol."}')
        start = int(params.get('startTime', 0))
        end = int(params.get('endTime', 2**63))
        limit = min(int(params.get('limit', 500)), 1000)
        rows = [row for row in json.loads(content) if start <= row[0] <= end][:limit]
        return Response(200, json.dumps(rows).encode())
