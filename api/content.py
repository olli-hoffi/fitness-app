"""Load and save seeded content from CONTENT_DIR."""
from api import store


def load_exercises() -> dict:
    items = store.read_json(store.CONTENT_DIR / "exercises.json") or []
    return {e["id"]: e for e in items}


def load_skills() -> dict:
    out = {}
    for p in store.list_json(store.CONTENT_DIR / "skills"):
        tree = store.read_json(p)
        out[tree["skillId"]] = tree
    return out


def load_skeletons() -> dict:
    return store.read_json(store.CONTENT_DIR / "week-skeletons.json") or {}


def load_templates() -> dict:
    return store.read_json(store.CONTENT_DIR / "session-templates.json") or {}


def save_exercise(ex: dict) -> None:
    items = store.read_json(store.CONTENT_DIR / "exercises.json") or []
    items = [e for e in items if e["id"] != ex["id"]] + [ex]
    store.write_json(store.CONTENT_DIR / "exercises.json", sorted(items, key=lambda e: e["id"]))
