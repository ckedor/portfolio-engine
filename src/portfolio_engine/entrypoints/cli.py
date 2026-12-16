"""`python -m portfolio_engine <command>`: the operations, by hand.

setup        migrate, ingest, write the sample trades if there are none,
             consolidate (what the API runs when it starts)
migrate      apply the database migrations
ingest       bring what is missing from the providers
consolidate  recalculate the portfolio and store the reads
report       print the positions
"""

import sys

from portfolio_engine import composition
from portfolio_engine.entrypoints.startup import prepare


def main(argv: list[str]) -> int:
    command = argv[0] if argv else 'report'
    if command == 'setup':
        prepare()
    elif command == 'migrate':
        print(f'{composition.migrate_database()} migrations applied')
    elif command == 'ingest':
        composition.migrate_database()
        service = composition.build_ingestion_service()
        for result in service.ingest():
            detail = f'  {result.detail}' if result.detail else ''
            print(f'{result.source:<28}{result.status:<8}{result.rows:>8} rows{detail}')
    elif command == 'consolidate':
        service = composition.build_consolidation_service()
        result = service.consolidate()
        print(f'{result.trades} trades consolidated in {result.duration_ms:.0f} ms')
    elif command == 'report':
        service = composition.build_portfolio_read_service()
        overview = service.overview()
        print(
            f'{"asset":<14}{"quantity":>12}{"avg price":>12}{"price":>12}{"value":>14}{"return":>9}'
        )
        for p in overview['positions']:
            print(
                f'{p["ticker"]:<14}{p["quantity"]:>12,.2f}{p["average_price"]:>12,.2f}'
                f'{p["price"]:>12,.2f}{p["value"]:>14,.2f}{p["acc_return"]:>9.1%}'
            )
        print(f'{"portfolio":<50}{overview["value"]:>14,.2f}{overview["cagr"]:>8.1%} a.a.')
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
