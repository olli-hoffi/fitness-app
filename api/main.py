"""FastAPI application: the glue between the pure engines and the JSON store.

Routes are kept thin: parse the request, call an engine (or state.py for IO),
persist if needed, return. Domain-event and streak-day classification live in
api/derive.py. Routes may read the clock (datetime.date.today()) since they
are IO, but every engine call is given the date explicitly; no engine ever
reads datetime.now() itself.
"""
import datetime as dt
import re
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from api import analytics, content, derive, interpreter, nutrition, planner, readiness, review, state, store

app = FastAPI(title="Fitness OS API")

# sessionId is used verbatim to build a filename (logs/workouts/{sessionId}.json);
# restrict to a safe charset so it can never contain a path separator or "..".
_SAFE_ID_RE = re.compile(r"^[A-Za-z0-9._-]+$")

_REQUIRED_READINESS_FIELDS = (
    "sleepHours", "sleepQuality", "stress", "soreness", "pain", "motivation",
)


# ---------------------------------------------------------------------------
# onboarding
# ---------------------------------------------------------------------------

@app.get("/api/onboarding-draft")
def get_onboarding_draft():
    return state.get_onboarding_draft()


@app.put("/api/onboarding-draft")
def put_onboarding_draft(draft: dict):
    state.put_onboarding_draft(draft)
    return draft


@app.post("/api/onboarding/complete")
def complete_onboarding():
    answers = state.get_onboarding_draft()
    if not answers:
        raise HTTPException(400, "No onboarding draft to complete.")

    skills_content = content.load_skills()
    baseline = interpreter.interpret(answers, skills_content)
    # interpret() does not set createdAt or attach the running event; the
    # route is the IO layer, so both are added here. The event is needed by
    # the planner (skeletons.select) to sequence a running-event block.
    baseline["event"] = answers.get("event")
    baseline["createdAt"] = dt.datetime.now().isoformat()
    # interpret() also doesn't carry the user's training environment forward;
    # the planner (assemble()/_passes()) needs equipment to filter and
    # substitute exercises, and the UI needs gymType/runningAccess. Attach
    # them here for the same reason as event: this is the IO layer.
    baseline["equipment"] = answers.get("equipment") or []
    baseline["gymType"] = answers.get("gymType")
    baseline["runningAccess"] = answers.get("runningAccess")

    store.archive_baseline()
    state.put_baseline(baseline)
    state.delete_onboarding_draft()
    return baseline


# ---------------------------------------------------------------------------
# baseline
# ---------------------------------------------------------------------------

@app.get("/api/baseline")
def get_baseline():
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")
    return baseline


@app.patch("/api/baseline")
def patch_baseline(patch: dict):
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")

    baseline.update(patch)

    if "nutritionProfile" in patch:
        profile = baseline["nutritionProfile"]
        goal = profile.get("goal") or "maintain"
        weekly_hours = (
            (baseline.get("weeklyCardioHours") or 0) + (baseline.get("weeklyStrengthHours") or 0)
        )
        baseline["nutritionTargets"] = nutrition.targets(
            {**profile, "goal": goal}, weekly_training_hours=weekly_hours
        )

    if "runBenchmark" in patch and patch["runBenchmark"]:
        bench = patch["runBenchmark"]
        baseline["paceZones"] = interpreter.pace_zones(bench["seconds"], bench["distanceKm"])
        baseline["vdot"] = interpreter.race_vdot(bench["seconds"], bench["distanceKm"])

    state.put_baseline(baseline)
    return baseline


# ---------------------------------------------------------------------------
# plans
# ---------------------------------------------------------------------------

@app.post("/api/plans/generate")
def generate_plan(week: str):
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")

    week_start_date = store.week_start(week)
    plans_by_id = {pid: state.get_plan(pid) for pid in state.list_plan_ids()}
    review_by_wid = {pid: state.get_review(pid) for pid in plans_by_id}
    context = derive.plan_context(week, plans_by_id, review_by_wid, state.readiness_history()[-14:])
    bundle = state.content_bundle()

    plan = planner.generate_plan(baseline, week_start_date, context, bundle)

    existing = state.get_plan(week)
    if existing is not None:
        previous_versions = existing.get("previousVersions") or []
        previous_versions.append({k: v for k, v in existing.items() if k != "previousVersions"})
        plan["previousVersions"] = previous_versions
    else:
        plan["previousVersions"] = []

    state.save_plan(plan, week)
    return plan


@app.get("/api/plans/current")
def get_current_plan():
    wid = store.week_id(dt.date.today())
    plan = state.get_plan(wid)
    if plan is None:
        raise HTTPException(404, "No plan generated for the current week yet.")
    return plan


@app.get("/api/plans/{wid}")
def get_plan(wid: str):
    plan = state.get_plan(wid)
    if plan is None:
        raise HTTPException(404, f"No plan for week {wid}.")
    return plan


@app.post("/api/plans/{wid}/sessions/{sid}/move")
def move_session(wid: str, sid: str, body: dict):
    plan = state.get_plan(wid)
    if plan is None:
        raise HTTPException(404, f"No plan for week {wid}.")
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")

    try:
        moved = planner.move_session(plan, sid, body["date"], baseline)
    except ValueError as e:
        raise HTTPException(400, str(e))

    state.save_plan(moved, wid)
    return moved


# ---------------------------------------------------------------------------
# today
# ---------------------------------------------------------------------------

@app.get("/api/today")
def get_today(today: str | None = None):
    today_date = dt.date.fromisoformat(today) if today else dt.date.today()
    today_iso = today_date.isoformat()
    wid = store.week_id(today_date)
    plan = state.get_plan(wid)

    session = None
    if plan:
        session = next((s for s in plan["sessions"] if s["date"] == today_iso), None)

    readiness_today = state.get_readiness(today_iso)
    in_progress = next(
        (w for w in state.list_workouts() if w.get("inProgress") and w.get("date") == today_iso),
        None,
    )

    week_status = {"done": 0, "planned": 0}
    if plan:
        training = [s for s in plan["sessions"] if s["type"] != "rest"]
        workouts = state.list_workouts(wid)
        logged_ids = {w["sessionId"] for w in workouts if not w.get("inProgress")}
        week_status = {
            "done": sum(1 for s in training if s["id"] in logged_ids),
            "planned": len(training),
        }

    dates = [(store.week_start(wid) + dt.timedelta(days=i)).isoformat() for i in range(7)]
    workouts_all = state.list_workouts()
    readiness_all = {r["date"]: r for r in state.readiness_history()}
    events = derive.dated_events(dates, plan, workouts_all, readiness_all)
    streak = analytics.streak(events, today_iso)

    return {
        "date": today_iso,
        "session": session,
        "readiness": readiness_today,
        "inProgressWorkout": in_progress,
        "weekStatus": week_status,
        "streak": streak,
    }


# ---------------------------------------------------------------------------
# readiness
# ---------------------------------------------------------------------------

@app.post("/api/readiness")
def post_readiness(body: dict):
    check = {k: v for k, v in body.items() if k != "decisionOverride"}

    missing = [f for f in _REQUIRED_READINESS_FIELDS if f not in check]
    if missing:
        raise HTTPException(400, f"missing readiness fields: {', '.join(missing)}")
    try:
        dt.date.fromisoformat(check.get("date", ""))
    except (TypeError, ValueError):
        raise HTTPException(400, "invalid date")

    history = state.readiness_history()
    result = readiness.evaluate(check, history)

    decision = derive.readiness_decision(result["status"], body.get("decisionOverride"))
    record = {**check, **result, "decision": decision}
    state.save_readiness(record)

    swapped_session = None
    wid = store.week_id(dt.date.fromisoformat(check["date"]))
    plan = state.get_plan(wid)
    if plan is not None and decision == "recovery":
        session = next((s for s in plan["sessions"] if s["date"] == check["date"]), None)
        if session is not None and session["type"] != "rest" and session.get("fallbackRed"):
            session["status"] = "swapped-red"
            swapped_session = session
            state.save_plan(plan, wid)

    return {**record, "swappedSession": swapped_session}


# ---------------------------------------------------------------------------
# workouts
# ---------------------------------------------------------------------------

@app.post("/api/workouts")
def post_workout(log: dict):
    log.setdefault("completion", "partial")
    log.setdefault("rpe", None)
    log.setdefault("inProgress", False)
    session_id = log.get("sessionId")
    if (
        not isinstance(session_id, str)
        or not session_id
        or not _SAFE_ID_RE.match(session_id)
        or ".." in session_id
    ):
        raise HTTPException(400, "invalid sessionId")
    state.save_workout(log)
    return log


@app.get("/api/workouts")
def get_workouts(week: str | None = None):
    return state.list_workouts(week)


@app.get("/api/workouts/in-progress")
def get_in_progress_workouts():
    return [w for w in state.list_workouts() if w.get("inProgress")]


@app.get("/api/history")
def get_history(limit: int = 50):
    workouts = [{"kind": "workout", **w} for w in state.list_workouts()]
    readiness_entries = [{"kind": "readiness", **r} for r in state.readiness_history()]
    merged = workouts + readiness_entries
    merged.sort(key=lambda e: e.get("date") or "", reverse=True)
    return merged[:limit]


# ---------------------------------------------------------------------------
# nutrition
# ---------------------------------------------------------------------------

@app.get("/api/nutrition/{date}")
def get_nutrition(date: str):
    day = state.get_nutrition(date)
    if day is None:
        raise HTTPException(404, f"No nutrition log for {date}.")
    return day


@app.post("/api/nutrition/{date}")
def post_nutrition(date: str, day: dict):
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")

    day["date"] = date
    day["totals"] = nutrition.day_totals(day.get("meals") or [])

    prior_days = [d for d in state.list_nutrition() if d["date"] < date]
    rolling = nutrition.rolling_weight(prior_days) if prior_days else day.get("weightKg")
    profile = dict(baseline.get("nutritionProfile") or {})
    if rolling:
        profile["weightKg"] = rolling
    goal = profile.get("goal") or "maintain"
    weekly_hours = (
        (baseline.get("weeklyCardioHours") or 0) + (baseline.get("weeklyStrengthHours") or 0)
    )
    day["targetsSnapshot"] = nutrition.targets({**profile, "goal": goal}, weekly_training_hours=weekly_hours)

    state.save_nutrition(day)
    return day


@app.get("/api/meal-presets")
def get_meal_presets():
    return state.get_presets()


@app.post("/api/meal-presets")
def post_meal_preset(preset: dict):
    state.save_preset(preset)
    return preset


# ---------------------------------------------------------------------------
# reviews
# ---------------------------------------------------------------------------

@app.get("/api/reviews/{wid}")
def get_review(wid: str):
    stored = state.get_review(wid)
    if stored is not None:
        return stored

    plan = state.get_plan(wid)
    if plan is None:
        raise HTTPException(404, f"No plan for week {wid}; nothing to review.")
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")

    workouts = state.list_workouts(wid)
    week_start_date = store.week_start(wid)
    week_dates = {(week_start_date + dt.timedelta(days=i)).isoformat() for i in range(7)}
    readiness_days = [r for r in state.readiness_history() if r["date"] in week_dates]
    nutrition_days = [d for d in state.list_nutrition() if d["date"] in week_dates]
    skills_content = content.load_skills()

    built = review.build(
        wid, plan, workouts, readiness_days, nutrition_days,
        baseline.get("nutritionTargets") or {}, skills_content, baseline,
        content.load_exercises(),
    )
    state.save_review(built, wid)
    return built


@app.post("/api/reviews/{wid}/decision")
def post_review_decision(wid: str, body: dict):
    stored = state.get_review(wid)
    if stored is None:
        raise HTTPException(404, f"No review for week {wid} to decide on.")
    stored["decision"] = {
        "decision": body.get("decision"),
        "finalAdjustment": body.get("finalAdjustment"),
    }
    state.save_review(stored, wid)
    return stored


# ---------------------------------------------------------------------------
# analytics
# ---------------------------------------------------------------------------

@app.get("/api/analytics/score")
def get_score(today: str | None = None):
    baseline = state.get_baseline()
    if baseline is None:
        raise HTTPException(404, "No baseline yet; complete onboarding first.")
    today_iso = today or dt.date.today().isoformat()
    events = derive.domain_events(state.list_workouts())
    return analytics.domain_scores(baseline.get("domains") or {}, events, today_iso)


@app.get("/api/analytics/trends")
def get_trends(weeks: int = 8):
    today = dt.date.today()
    week_ids = [
        store.week_id(today - dt.timedelta(weeks=i))
        for i in range(weeks - 1, -1, -1)
    ]
    workouts = state.list_workouts()
    mix = analytics.load_mix(workouts, week_ids)

    # Fold per-week readiness and bodyweight averages into the same entries so
    # the Trends screen can chart them alongside the load mix. Weeks without
    # data stay None; the chart skips them.
    readiness_by_week: dict[str, list[float]] = {wid: [] for wid in week_ids}
    for r in state.readiness_history():
        wid = store.week_id(dt.date.fromisoformat(r["date"]))
        if wid in readiness_by_week and r.get("score") is not None:
            readiness_by_week[wid].append(r["score"])

    weight_by_week: dict[str, list[float]] = {wid: [] for wid in week_ids}
    for day in state.list_nutrition():
        if not day.get("weightKg"):
            continue
        wid = store.week_id(dt.date.fromisoformat(day["date"]))
        if wid in weight_by_week:
            weight_by_week[wid].append(day["weightKg"])

    for entry in mix:
        scores = readiness_by_week[entry["weekId"]]
        weights = weight_by_week[entry["weekId"]]
        entry["readinessAvg"] = round(sum(scores) / len(scores), 1) if scores else None
        entry["bodyweightKg"] = round(sum(weights) / len(weights), 1) if weights else None
    return mix


@app.get("/api/analytics/muscle-volume")
def get_muscle_volume(week: str | None = None):
    wid = week or store.week_id(dt.date.today())
    exercises = content.load_exercises()
    return analytics.muscle_volume(state.list_workouts(), exercises, wid)


@app.get("/api/analytics/prs")
def get_prs():
    workouts = sorted(state.list_workouts(), key=lambda w: w.get("date") or "")
    prs = []
    for i, log in enumerate(workouts):
        found = analytics.detect_prs(log, workouts[:i])
        for pr in found:
            prs.append({**pr, "date": log.get("date"), "sessionId": log.get("sessionId")})
    return prs


@app.get("/api/analytics/streak")
def get_streak(today: str | None = None):
    today_date = dt.date.fromisoformat(today) if today else dt.date.today()
    today_iso = today_date.isoformat()
    wid = store.week_id(today_date)
    plan = state.get_plan(wid)
    week_start_date = store.week_start(wid)
    dates = [(week_start_date + dt.timedelta(days=i)).isoformat() for i in range(7)]
    workouts = state.list_workouts()
    readiness_by_date = {r["date"]: r for r in state.readiness_history()}
    events = derive.dated_events(dates, plan, workouts, readiness_by_date)
    return analytics.streak(events, today_iso)


# ---------------------------------------------------------------------------
# content
# ---------------------------------------------------------------------------

@app.get("/api/content/exercises")
def get_exercises():
    return content.load_exercises()


@app.get("/api/content/skills")
def get_skills():
    return content.load_skills()


@app.get("/api/content/skeletons")
def get_skeletons():
    return content.load_skeletons()


_REQUIRED_EXERCISE_FIELDS = ("id", "name", "equipment", "targetMuscles")


@app.post("/api/content/exercises")
def post_exercise(exercise: dict):
    missing = [f for f in _REQUIRED_EXERCISE_FIELDS if f not in exercise]
    if missing:
        raise HTTPException(400, f"Missing required field(s): {', '.join(missing)}.")
    content.save_exercise(exercise)
    return exercise


# ---------------------------------------------------------------------------
# static web build (mounted last so it never shadows /api routes)
# ---------------------------------------------------------------------------

class _SPAStaticFiles(StaticFiles):
    """Serve the built SPA, falling back to index.html for client-side routes
    (e.g. /plan, /progress) so a deep link or refresh does not 404. API routes
    are registered before this mount, so they always take precedence."""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            # Never mask unknown API paths as the SPA shell; those stay 404.
            if exc.status_code == 404 and not path.startswith("api"):
                return await super().get_response("index.html", scope)
            raise


_WEB_DIST = Path(__file__).resolve().parents[1] / "web" / "dist"
if _WEB_DIST.exists():
    app.mount("/", _SPAStaticFiles(directory=str(_WEB_DIST), html=True), name="web")
