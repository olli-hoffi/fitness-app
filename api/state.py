"""Thin IO state layer used only by routes.

Every function here is a direct read/write against the JSON file store under
DATA_DIR. No business logic lives here: routes call the pure engines, then
use this module to persist or fetch. File layout (relative to DATA_DIR):

    baseline.json
    onboarding-draft.json
    plans/<wid>.json
    logs/readiness/<date>.json
    logs/workouts/<session-id>.json
    logs/nutrition/<date>.json
    meals-library.json
    reviews/<wid>.json
"""
from api import content, store
from api.store import DATA_DIR


def get_onboarding_draft() -> dict | None:
    return store.read_json(DATA_DIR / "onboarding-draft.json")


def put_onboarding_draft(draft: dict) -> None:
    store.write_json(DATA_DIR / "onboarding-draft.json", draft)


def delete_onboarding_draft() -> None:
    path = DATA_DIR / "onboarding-draft.json"
    if path.exists():
        path.unlink()


def get_baseline() -> dict | None:
    return store.read_json(DATA_DIR / "baseline.json")


def put_baseline(baseline: dict) -> None:
    store.write_json(DATA_DIR / "baseline.json", baseline)


def get_plan(wid: str) -> dict | None:
    return store.read_json(DATA_DIR / "plans" / f"{wid}.json")


def save_plan(plan: dict, wid: str) -> None:
    store.write_json(DATA_DIR / "plans" / f"{wid}.json", plan)


def list_plan_ids() -> list[str]:
    return [p.stem for p in store.list_json(DATA_DIR / "plans")]


def list_workouts(wid: str | None = None) -> list[dict]:
    logs = [store.read_json(p) for p in store.list_json(DATA_DIR / "logs" / "workouts")]
    logs = [log for log in logs if log is not None]
    if wid is not None:
        logs = [log for log in logs if log.get("weekId") == wid]
    return logs


def save_workout(log: dict) -> None:
    session_id = log["sessionId"]
    store.write_json(DATA_DIR / "logs" / "workouts" / f"{session_id}.json", log)


def get_readiness(date: str) -> dict | None:
    return store.read_json(DATA_DIR / "logs" / "readiness" / f"{date}.json")


def save_readiness(check: dict) -> None:
    store.write_json(DATA_DIR / "logs" / "readiness" / f"{check['date']}.json", check)


def readiness_history() -> list[dict]:
    entries = [store.read_json(p) for p in store.list_json(DATA_DIR / "logs" / "readiness")]
    entries = [e for e in entries if e is not None]
    entries.sort(key=lambda e: e["date"])
    return entries


def get_nutrition(date: str) -> dict | None:
    return store.read_json(DATA_DIR / "logs" / "nutrition" / f"{date}.json")


def save_nutrition(day: dict) -> None:
    store.write_json(DATA_DIR / "logs" / "nutrition" / f"{day['date']}.json", day)


def list_nutrition() -> list[dict]:
    entries = [store.read_json(p) for p in store.list_json(DATA_DIR / "logs" / "nutrition")]
    entries = [e for e in entries if e is not None]
    entries.sort(key=lambda e: e["date"])
    return entries


def get_presets() -> list[dict]:
    return store.read_json(DATA_DIR / "meals-library.json") or []


def save_preset(preset: dict) -> None:
    presets = get_presets()
    presets = [p for p in presets if p.get("id") != preset.get("id")] + [preset]
    store.write_json(DATA_DIR / "meals-library.json", presets)


def get_review(wid: str) -> dict | None:
    return store.read_json(DATA_DIR / "reviews" / f"{wid}.json")


def save_review(review: dict, wid: str) -> None:
    store.write_json(DATA_DIR / "reviews" / f"{wid}.json", review)


def content_bundle() -> dict:
    return {
        "exercises": content.load_exercises(),
        "skills": content.load_skills(),
        "skeletons": content.load_skeletons(),
        "templates": content.load_templates(),
    }
