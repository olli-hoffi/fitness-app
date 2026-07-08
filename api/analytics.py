"""Analytics engine (pure): domain scores, PRs, load mix, streaks, muscle volume, stats.

WorkoutLog field-shape contract (what every function below reads; routes/other
tasks must emit logs in this shape):

    {
        "date": "YYYY-MM-DD",           # ISO date string
        "weekId": "2026-W23",           # store.week_id() format, used by load_mix/muscle_volume
        "sessionType": "strength",      # "strength" | "run-easy" | "run-long" | "run-intervals" |
                                         # "run-strides" | "skill" | "mobility" | ... (anything
                                         # starting with "run-" is cardio; "strength" and "skill"
                                         # are their own groups; everything else is "other")
        "minutes": 45,                  # total session minutes (int or float)
        "strengthSets": [
            {"exerciseId": "back-squat", "weight": 100, "reps": 5},
            ...
        ],
        "runSummary": {                 # or None when the session has no run component
            "distanceKm": 5.0,
            "avgPaceSecPerKm": 300,
        },
        "skillWork": [
            {"exerciseId": "front-lever-hold", "holdSeconds": 10, "reps": None},
            {"exerciseId": "pull-up", "holdSeconds": None, "reps": 8},
            ...
        ],
    }

No file IO, no datetime.now(); all "today" values are passed in as ISO date strings.
"""
import datetime as dt

DOMAINS = (
    "strength", "hypertrophyOrPhysique", "runningEndurance", "speedOrPower",
    "mobility", "calisthenicsSkill", "recovery", "nutritionConsistency", "bodyMaintenance",
)

_PACE_BUCKETS = (
    ("1k", 0.0, 2.5),
    ("5k", 2.5, 7.5),
    ("10k", 7.5, 15.0),
    ("long", 15.0, float("inf")),
)


def _iso(d) -> dt.date:
    return d if isinstance(d, dt.date) else dt.date.fromisoformat(d)


def epley_1rm(weight: float, reps: int) -> float:
    return weight * (1 + reps / 30)


def _pace_bucket(distance_km: float) -> str:
    for label, lo, hi in _PACE_BUCKETS:
        if lo <= distance_km < hi:
            return label
    return "long"


def _best_lift_epley(log: dict) -> dict:
    """Best Epley 1RM per exerciseId within a single log's strength sets.

    Sets missing weight or reps (bodyweight work, malformed logs) are skipped
    rather than raising: one odd log must never break the PR endpoint.
    """
    best = {}
    for s in log.get("strengthSets") or []:
        if s.get("weight") is None or s.get("reps") is None:
            continue
        e1rm = epley_1rm(s["weight"], s["reps"])
        exercise_id = s["exerciseId"]
        if exercise_id not in best or e1rm > best[exercise_id]:
            best[exercise_id] = e1rm
    return best


def _best_pace_by_bucket(log: dict) -> dict:
    run = log.get("runSummary")
    if not run or run.get("distanceKm") is None or run.get("avgPaceSecPerKm") is None:
        return {}
    bucket = _pace_bucket(run["distanceKm"])
    return {bucket: run["avgPaceSecPerKm"]}


def _best_skill_by_drill(log: dict) -> dict:
    """Best holdSeconds (or reps, if no hold) per skill exerciseId in a single log."""
    best = {}
    for drill in log.get("skillWork") or []:
        value = drill.get("holdSeconds")
        if value is None:
            value = drill.get("reps")
        if value is None:
            continue
        exercise_id = drill["exerciseId"]
        if exercise_id not in best or value > best[exercise_id]:
            best[exercise_id] = value
    return best


def detect_prs(new_log: dict, history: list[dict]) -> list[dict]:
    prs = []

    history_lift_best: dict[str, float] = {}
    history_pace_best: dict[str, float] = {}
    history_skill_best: dict[str, float] = {}
    for h in history:
        for exercise_id, e1rm in _best_lift_epley(h).items():
            if exercise_id not in history_lift_best or e1rm > history_lift_best[exercise_id]:
                history_lift_best[exercise_id] = e1rm
        for bucket, pace in _best_pace_by_bucket(h).items():
            if bucket not in history_pace_best or pace < history_pace_best[bucket]:
                history_pace_best[bucket] = pace
        for exercise_id, value in _best_skill_by_drill(h).items():
            if exercise_id not in history_skill_best or value > history_skill_best[exercise_id]:
                history_skill_best[exercise_id] = value

    for exercise_id, e1rm in _best_lift_epley(new_log).items():
        previous = history_lift_best.get(exercise_id)
        if previous is None or e1rm > previous:
            prs.append({"kind": "lift", "label": exercise_id, "value": e1rm, "previous": previous})

    for bucket, pace in _best_pace_by_bucket(new_log).items():
        previous = history_pace_best.get(bucket)
        if previous is None or pace < previous:
            prs.append({"kind": "pace", "label": bucket, "value": pace, "previous": previous})

    for exercise_id, value in _best_skill_by_drill(new_log).items():
        previous = history_skill_best.get(exercise_id)
        if previous is None or value > previous:
            prs.append({"kind": "skill", "label": exercise_id, "value": value, "previous": previous})

    return prs


def _load_group(session_type: str) -> str:
    if session_type.startswith("run-"):
        return "cardio"
    if session_type in ("strength", "skill"):
        return session_type
    return "other"


def load_mix(logs: list[dict], week_ids: list[str]) -> list[dict]:
    totals = {wid: {"cardio": 0, "strength": 0, "skill": 0, "other": 0} for wid in week_ids}
    for log in logs:
        wid = log.get("weekId")
        if wid not in totals:
            continue
        group = _load_group(log["sessionType"])
        totals[wid][group] += log.get("minutes", 0)
    return [{"weekId": wid, **totals[wid]} for wid in week_ids]


def muscle_volume(logs: list[dict], exercises: dict, wid: str) -> dict:
    volume: dict[str, int] = {}
    for log in logs:
        if log.get("weekId") != wid:
            continue
        for s in log.get("strengthSets") or []:
            exercise = exercises.get(s["exerciseId"])
            if not exercise:
                continue
            for muscle in exercise.get("targetMuscles") or []:
                volume[muscle] = volume.get(muscle, 0) + 1
    return volume


def streak(dated_events: dict, today: str) -> dict:
    dates_sorted = sorted(dated_events.keys())
    if not dates_sorted:
        return {"current": 0, "best": 0}

    current = 0
    best = 0
    run = 0
    today_date = _iso(today)
    for date_str in dates_sorted:
        if _iso(date_str) > today_date:
            continue
        status = dated_events[date_str]
        if status == "planned-missed":
            run = 0
        else:  # "kept" or "free"
            run += 1
            best = max(best, run)
    current = run
    return {"current": current, "best": best}


def _clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def domain_scores(baseline: dict, events: list[dict], today: str) -> dict:
    today_date = _iso(today)
    out = {}
    for domain in baseline:
        base = baseline[domain]["level"]
        domain_events = [e for e in events if e["domain"] == domain]

        positive_evidence = []
        exposure_within_28 = False
        for e in domain_events:
            age_days = (today_date - _iso(e["date"])).days
            if 0 <= age_days <= 56:
                positive_evidence.append(f"{e['kind']} on {e['date']}")
            if 0 <= age_days <= 28:
                exposure_within_28 = True

        score = base + 0.5 * len(positive_evidence)
        if not exposure_within_28:
            score -= 1
        score = _clamp(score, base - 1, 5)

        out[domain] = {"score": score, "base": base, "evidence": positive_evidence}
    return out


def all_time_stats(logs: list[dict]) -> dict:
    workouts = len(logs)
    hours = sum(log.get("minutes", 0) for log in logs) / 60
    run_km = sum(
        (log.get("runSummary") or {}).get("distanceKm", 0)
        for log in logs
    )
    return {"workouts": workouts, "hours": round(hours, 2), "runKm": round(run_km, 2)}
