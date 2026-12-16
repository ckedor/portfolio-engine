import shutil

import pytest

from portfolio_engine import config


@pytest.fixture(scope='session')
def prepared_database(tmp_path_factory):
    """The whole first load (migrate, ingest, sample trades, consolidate),
    done once for the session."""
    from portfolio_engine.entrypoints.startup import prepare

    path = tmp_path_factory.mktemp('db') / 'portfolio.db'
    patch = pytest.MonkeyPatch()
    patch.setattr(config, 'DATABASE_PATH', path)
    prepare()
    patch.undo()
    return path


@pytest.fixture
def database(prepared_database, tmp_path, monkeypatch):
    """A copy of the prepared database, for one test to change."""
    path = tmp_path / 'portfolio.db'
    shutil.copy(prepared_database, path)
    monkeypatch.setattr(config, 'DATABASE_PATH', path)
    return path


@pytest.fixture
def empty_database(tmp_path, monkeypatch):
    from portfolio_engine import composition

    path = tmp_path / 'empty.db'
    monkeypatch.setattr(config, 'DATABASE_PATH', path)
    composition.migrate_database()
    return path
