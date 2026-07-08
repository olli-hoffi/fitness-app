import datetime as dt
import importlib
from pathlib import Path

import pytest

from api import store


@pytest.fixture
def scoped_store(tmp_path, monkeypatch):
    """Reload store with FITNESS_DATA_DIR pointed at tmp_path, matching the
    pattern in test_api.py's client fixture. Needed because write_json and
    read_json now assert containment within the current DATA_DIR/CONTENT_DIR
    (path-traversal guard); a bare tmp_path is outside those roots unless we
    point the roots at it."""
    monkeypatch.setenv("FITNESS_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("FITNESS_CONTENT_DIR", str(tmp_path / "content"))
    importlib.reload(store)
    yield store
    importlib.reload(store)


def test_week_id_and_start_roundtrip():
    d = dt.date(2026, 7, 2)          # Thursday
    wid = store.week_id(d)
    assert wid == "2026-W27"
    assert store.week_start(wid) == dt.date(2026, 6, 29)  # Monday

def test_write_and_read_json_atomic(scoped_store, tmp_path):
    p = tmp_path / "nested" / "x.json"
    scoped_store.write_json(p, {"a": 1})
    assert scoped_store.read_json(p) == {"a": 1}
    assert not p.with_suffix(".json.tmp").exists()

def test_read_missing_returns_none(scoped_store, tmp_path):
    assert scoped_store.read_json(tmp_path / "nope.json") is None

def test_list_json_sorted(scoped_store, tmp_path):
    scoped_store.write_json(tmp_path / "b.json", {})
    scoped_store.write_json(tmp_path / "a.json", {})
    assert [p.name for p in scoped_store.list_json(tmp_path)] == ["a.json", "b.json"]

def test_write_json_rejects_path_outside_data_and_content_dir(scoped_store, tmp_path):
    outside = tmp_path.parent / "escaped.json"
    with pytest.raises(ValueError):
        scoped_store.write_json(outside, {"a": 1})
    assert not outside.exists()
