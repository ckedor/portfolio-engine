"""B3's historical quote files (COTAHIST): every spot session of a period.

Free and official. A closed year is one file (`COTAHIST_A2024.ZIP`); in the
current year each closed month is its own (`COTAHIST_M032026.ZIP`). Inside, a
fixed-width text file in Latin-1; the positions below are B3's layout, from 0.
"""

import io
import zipfile
from datetime import date

from portfolio_engine.infra.http import IntegrationError, Transport

BASE_URL = 'https://bvmf.bmfbovespa.com.br/InstDados/SerHist/{name}'

QUOTE_RECORD = '01'
SPOT_MARKET = '010'


class B3CotahistClient:
    def __init__(self, transport: Transport) -> None:
        self.transport = transport

    def get_file_bars(self, name: str, tickers: set[str]) -> list[dict] | None:
        """The sessions of `tickers` in one file, or None when B3 has not
        published it. Each bar: ticker, date, open, high, low, close, isin."""
        url = BASE_URL.format(name=name)
        response = self.transport.get(url)
        if response.status == 404:
            return None
        response.raise_for_status(url)
        try:
            archive = zipfile.ZipFile(io.BytesIO(response.content))
        except zipfile.BadZipFile as error:
            raise IntegrationError(f'{name} is not a ZIP file') from error
        bars = []
        for member in archive.namelist():
            for line in archive.read(member).decode('latin-1').splitlines():
                if line[:2] != QUOTE_RECORD or line[24:27] != SPOT_MARKET:
                    continue
                ticker = line[12:24].strip()
                if ticker not in tickers:
                    continue
                # FATCOT: prices are per share or per lot of a thousand.
                factor = int(line[210:217])
                bars.append(
                    {
                        'ticker': ticker,
                        'date': date(int(line[2:6]), int(line[6:8]), int(line[8:10])),
                        'open': int(line[56:69]) / 100 / factor,
                        'high': int(line[69:82]) / 100 / factor,
                        'low': int(line[82:95]) / 100 / factor,
                        'close': int(line[108:121]) / 100 / factor,
                        'isin': line[230:242],
                    }
                )
        return bars
