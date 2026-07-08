"""Route-layer derivation helpers: domain events, streak day classification,
plan-generation context, and the readiness decision rule.

Pure functions that turn stored workouts/readiness/plans into the small event
shapes the engines expect. Kept out of main.py to keep routes thin; still no
file IO and no clock reads (callers pass in whatever they already loaded from
state.py / the clock).
"""
from api.planner import sessions as planner_sessions

_TYPE_DOMAIN = planner_sessions._TYPE_DOMAIN


def domain_events(workouts: list[dict]) -> list[dict]:
    """One event per logged (non-rest, completed) workout, domain inferred
    from sessionType the same way the planner maps session type -> domain."""
    events = []
    for log in workouts:
        if log.get("inProgress"):
            continue
        session_type = log.get("sessionType")
        domain = _TYPE_DOMAIN.get(session_type)
        if domain is None:
            continue
        date = log.get("date")
        if date is None:
            continue
        events.append({"domain": domain, "date": date, "kind": session_type})
    return events


def classify_day(date: str, plan: dict | None, workouts: list[dict],
                  readiness_by_date: dict) -> str:
    """One of "kept" | "planned-missed" | "free" for a single calendar date.

    Rules (see task-9 brief): workout logged for that date, OR a readiness
    decision of recovery/rest that day, OR it is a planned rest day, OR the
    week is a deload week -> "kept". A planned training-session day with no
    logged workout -> "planned-missed". Anything else -> "free".
    """
    logged = any(
        w.get("date") == date and not w.get("inProgress")
        for w in workouts
    )
    if logged:
        return "kept"

    check = readiness_by_date.get(date)
    if check and check.get("decision") in ("recovery", "rest"):
        return "kept"

    session = None
    if plan:
        session = next((s for s in plan.get("sessions") or [] if s.get("date") == date), None)
        if plan.get("blockType") == "deload":
            return "kept"

    if session is not None:
        if session.get("type") == "rest":
            return "kept"
        return "planned-missed"

    return "free"


def dated_events(dates: list[str], plan: dict | None, workouts: list[dict],
                 readiness_by_date: dict) -> dict:
    return {
        date: classify_day(date, plan, workouts, readiness_by_date)
        for date in dates
    }


def plan_context(wid: str, plans_by_id: dict, review_by_wid: dict, recent_readiness: list) -> dict:
    """Build the planner's context dict for week `wid`: plan history and weeks-
    since-deload from every earlier stored plan (sorted by week id, which sorts
    correctly since store.week_id is zero-padded "YYYY-Www"), and
    lastReviewDecision from the prior week's stored review, if any."""
    plan_ids = sorted(p for p in plans_by_id if p < wid)
    plan_history = [plans_by_id[pid].get("blockType") for pid in plan_ids if plans_by_id[pid]]

    weeks_since_deload = 0
    for block_type in reversed(plan_history):
        if block_type == "deload":
            break
        weeks_since_deload += 1

    prior_wid = plan_ids[-1] if plan_ids else None
    last_review_decision = None
    if prior_wid:
        prior_review = review_by_wid.get(prior_wid)
        if prior_review:
            last_review_decision = prior_review.get("decision")

    return {
        "lastReviewDecision": last_review_decision,
        "recentReadiness": recent_readiness,
        "weeksSinceDeload": weeks_since_deload,
        "planHistory": plan_history,
    }


def readiness_decision(status: str, decision_override: str | None) -> str:
    """green -> planned, yellow -> offer downgrade, red -> recovery (fallbackRed
    swap), unless the caller passed an explicit override."""
    if decision_override:
        return decision_override
    if status == "green":
        return "planned"
    if status == "yellow":
        return "downgrade-offered"
    return "recovery"
