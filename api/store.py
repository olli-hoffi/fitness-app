"""JSON file store: atomic writes, week ids, data/content dir resolution."""
import datetime as dt
import json
import os
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = Path(os.environ.get("FITNESS_DATA_DIR", APP_ROOT / "data"))
CONTENT_DIR = Path(os.environ.get("FITNESS_CONTENT_DIR", APP_ROOT / "content"))


def _assert_contained(path: Path) -> Path:
    """Resolve path and assert it lives inside the current DATA_DIR or
    CONTENT_DIR. Reads the module-level roots at call time (not import time)
    so test env overrides (FITNESS_DATA_DIR/FITNESS_CONTENT_DIR, applied via
    importlib.reload of this module) still take effect. Raises ValueError on
    escape, e.g. a caller-supplied id containing ".." that would otherwise
    write or read outside the intended root."""
    resolved = path.resolve()
    data_root = DATA_DIR.resolve()
    content_root = CONTENT_DIR.resolve()
    if resolved.is_relative_to(data_root) or resolved.is_relative_to(content_root):
        return resolved
    raise ValueError(f"path escapes data/content dir: {path}")


def read_json(path: Path):
    path = _assert_contained(Path(path))
    if not path.exists():
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_json(path: Path, data) -> None:
    path = _assert_contained(Path(path))
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def list_json(dirpath: Path) -> list[Path]:
    dirpath = Path(dirpath)
    if not dirpath.exists():
        return []
    return sorted(p for p in dirpath.iterdir() if p.suffix == ".json")


def week_id(d: dt.date) -> str:
    iso = d.isocalendar()
    return f"{iso.year}-W{iso.week:02d}"


def week_start(wid: str) -> dt.date:
    year, week = wid.split("-W")
    return dt.date.fromisocalendar(int(year), int(week), 1)


def archive_baseline() -> None:
    src = DATA_DIR / "baseline.json"
    if not src.exists():
        return
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    dest = DATA_DIR / "baseline-history" / f"baseline-{stamp}.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    os.replace(src, dest)
