"""What runs before the app serves: the same steps the command line has.

Synchronous on purpose: on a database already up to date it is a few cheap
reads, and on an empty one it is the whole first load, which the app cannot
serve without.
"""

import logging

from portfolio_engine import composition

log = logging.getLogger('portfolio_engine')


def prepare() -> None:
    composition.migrate_database()
    results = composition.build_ingestion_service().ingest()
    for result in results:
        if result.status != 'ok':
            log.warning('ingestion %s failed: %s', result.source, result.detail)
    seeded = composition.build_sample_trades_service().seed_if_empty()
    consolidation = composition.build_consolidation_service()
    if (
        seeded
        or any(r.rows for r in results if r.source != 'catalog')
        or not consolidation.is_current()
    ):
        done = consolidation.consolidate()
        log.info('consolidated %d trades in %.0f ms', done.trades, done.duration_ms)
