"""The providers themselves, over the internet: the transport for a machine
that has it. Every source the app reads is public and needs no key."""

import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from portfolio_engine.infra.http import Response

# Yahoo refuses a request without a browser's user agent.
HEADERS = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json, */*'}


class LiveTransport:
    def __init__(self, *, timeout: float = 60, attempts: int = 3, backoff: float = 2) -> None:
        self.timeout = timeout
        self.attempts = attempts
        self.backoff = backoff

    def get(self, url: str, params: dict[str, Any] | None = None) -> Response:
        if params:
            url = f'{url}?{urlencode(params)}'
        # B3's servers time out and answer 5xx now and then; a second try
        # usually goes through. A 4xx is the answer and is not retried.
        for attempt in range(1, self.attempts + 1):
            try:
                with urlopen(Request(url, headers=HEADERS), timeout=self.timeout) as answer:
                    return Response(answer.status, answer.read())
            except HTTPError as error:
                response = Response(error.code, error.read())
                if error.code < 500 or attempt == self.attempts:
                    return response
            except (URLError, TimeoutError):
                if attempt == self.attempts:
                    raise
            time.sleep(self.backoff * attempt)
        raise AssertionError('unreachable')
