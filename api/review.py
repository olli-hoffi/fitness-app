"""Review engine (pure): builds a WeeklyReview from a week's plan, workouts,
readiness, nutrition, and targets, plus one suggested adjustment.

WorkoutLog field-shape contract this module reads (in addition to the
analytics.py shape): every log carries

    {
        ...(the analytics.py WorkoutLog fields)...
        "sessionId": "2026-W28-3",   # matches a plan session's "id"
        "completion": "full" | "partial" | "aborted",
        "rpe": 6,                    # 1-10, from the session finish screen
    }

These three fields are read defensively with .get(); a log missing
"completion" is treated as not-full (so it never masks a skipped/partial
session), and a missing "rpe" is excluded from the mean-RPE calculation
rather than defaulting to a value that could tip rule 2 either way.

WEEKLYPLAN sessions (from planner/Task 7) do not expose "intensity" at the
top level for rest days, but do for every real session (mirroring the slot's
intensity: "easy" | "moderate" | "hard" | "rest"). "Planned hard sessions"
here means non-rest sessions with intensity == "hard"; this matches how
planner/adjustments.py caps and labels hard slots, so no extra derivation
is needed.

No file IO, no datetime.now(); week_id and all dates arrive via arguments.
"""

_BANNED = ()  # house style is enforced by wording choices below, not a filter

_PACE_TOLERANCE = 0.05


def _training_sessions(plan: dict) -> list:
    return [s for s in plan.get("sessions") or [] if s.get("type") != "rest"]


def _hard_sessions(plan: dict) -> list:
    return [s for s in _training_sessions(plan) if s.get("intensity") == "hard"]


def _logs_by_session_id(workouts: list) -> dict:
    by_id = {}
    for log in workouts:
        sid = log.get("sessionId")
        if sid is None:
            continue
        by_id[sid] = log
    return by_id


def _is_full(log: dict | None) -> bool:
    return bool(log) and log.get("completion") == "full"


def _red_readiness_count(readiness: list) -> int:
    return sum(1 for r in readiness if r.get("status") == "red")


def _green_readiness_count(readiness: list) -> int:
    return sum(1 for r in readiness if r.get("status") == "green")


def _mean_rpe(workouts: list) -> float | None:
    values = [w["rpe"] for w in workouts if w.get("rpe") is not None]
    if not values:
        return None
    return sum(values) / len(values)


def _rule1(plan: dict, workouts: list, readiness: list) -> dict | None:
    if _red_readiness_count(readiness) >= 2:
        return {"type": "reduce-hard", "by": 1}
    logs = _logs_by_session_id(workouts)
    hard = _hard_sessions(plan)
    no_full_log = sum(1 for s in hard if not _is_full(logs.get(s["id"])))
    if no_full_log >= 2:
        return {"type": "reduce-hard", "by": 1}
    return None


def _rule2(plan: dict, workouts: list, readiness: list) -> dict | None:
    training = _training_sessions(plan)
    if not training:
        return None
    logs = _logs_by_session_id(workouts)
    all_full = all(_is_full(logs.get(s["id"])) for s in training)
    if not all_full:
        return None
    mean_rpe = _mean_rpe(workouts)
    if mean_rpe is None or mean_rpe > 6:
        return None
    if _green_readiness_count(readiness) < 4:
        return None
    return {"type": "progress"}


def _best_skill_result(workouts: list, exercise_id: str) -> float | None:
    best = None
    for log in workouts:
        for drill in log.get("skillWork") or []:
            if drill.get("exerciseId") != exercise_id:
                continue
            value = drill.get("holdSeconds")
            if value is None:
                value = drill.get("reps")
            if value is None:
                continue
            if best is None or value > best:
                best = value
    return best


def _rule3(workouts: list, skills_content: dict, baseline: dict) -> dict | None:
    """Any skill node whose exit criterion is met by the best logged result
    for that node's exercise. "Advance" means move to the next node in the
    tree's nodes list; if the met node is the tree's last node, toNodeId
    stays on that same node (there is nowhere further to advance to)."""
    for profile in (baseline or {}).get("skillProfiles") or []:
        skill_id = profile.get("skillId")
        tree = (skills_content or {}).get(skill_id)
        if not tree:
            continue
        nodes = tree.get("nodes") or []
        current_id = profile.get("currentNodeId")
        node = next((n for n in nodes if n["id"] == current_id), None)
        if node is None:
            continue
        exit_criterion = node.get("exitCriterion") or {}
        exercise_id = exit_criterion.get("exerciseId")
        target_value = exit_criterion.get("value")
        if exercise_id is None or target_value is None:
            continue
        best = _best_skill_result(workouts, exercise_id)
        if best is None or best < target_value:
            continue
        index = nodes.index(node)
        to_node = nodes[index + 1]["id"] if index + 1 < len(nodes) else node["id"]
        return {"type": "advance-skill", "skillId": skill_id, "toNodeId": to_node}
    return None


def _nutrition_adherence(nutrition_days: list, targets: dict) -> float | None:
    from api import nutrition

    logged = [d for d in nutrition_days if d.get("totals")]
    if not logged:
        return None
    on_target = sum(1 for d in logged if nutrition.day_on_target(d["totals"], targets))
    return on_target / len(logged)


def _rule4(nutrition_days: list, targets: dict) -> dict | None:
    adherence = _nutrition_adherence(nutrition_days, targets)
    if adherence is None or adherence >= 0.5:
        return None
    return {"type": "nutrition-focus"}


def _text_for(effect: dict) -> str:
    kind = effect["type"]
    if kind == "reduce-hard":
        return (
            "Recovery signals were stretched this week, so next week trims one "
            "hard session to give the body room to catch up."
        )
    if kind == "progress":
        return (
            "Every planned session was completed at a comfortable effort with "
            "good readiness all week, so next week can step up a notch."
        )
    if kind == "advance-skill":
        return (
            f"The exit target for {effect['skillId']} was reached, so the plan "
            "moves on to the next step in that skill line."
        )
    if kind == "nutrition-focus":
        return (
            "Nutrition targets were on point on fewer than half of logged days, "
            "so next week puts the focus there before adding more training load."
        )
    return (
        "This week's plan matched well enough to repeat as is; no change is "
        "needed yet."
    )


def suggest(plan: dict, workouts: list, readiness: list, nutrition_days: list,
           targets: dict, skills_content: dict, baseline: dict) -> dict:
    """First-match-wins over the five rules; see the module docstring for the
    WorkoutLog and plan-session assumptions each rule relies on."""
    effect = (
        _rule1(plan, workouts, readiness)
        or _rule2(plan, workouts, readiness)
        or _rule3(workouts, skills_content, baseline)
        or _rule4(nutrition_days, targets)
        or {"type": "repeat"}
    )
    return {"text": _text_for(effect), "effect": effect}


def _pace_notes(plan: dict, workouts: list, baseline: dict) -> list:
    logs = _logs_by_session_id(workouts)
    sessions_by_id = {s["id"]: s for s in plan.get("sessions") or []}
    pace_zones = (baseline or {}).get("paceZones") or {}
    notes = []
    for sid, log in logs.items():
        run = log.get("runSummary")
        if not run or run.get("avgPaceSecPerKm") is None:
            continue
        session = sessions_by_id.get(sid)
        zone_value = None
        zone_name = None
        for item in (session or {}).get("mainWork") or []:
            if item.get("paceZone"):
                zone_name = item["paceZone"]
                zone_value = item.get("paceSecondsPerKm") or pace_zones.get(zone_name)
                break
        if zone_value is None:
            continue
        actual = run["avgPaceSecPerKm"]
        ratio = actual / zone_value
        if abs(ratio - 1) <= _PACE_TOLERANCE:
            status = "on target"
        elif ratio > 1:
            status = "slower than planned"
        else:
            status = "faster than planned"
        notes.append({
            "sessionId": sid,
            "zone": zone_name,
            "plannedSecPerKm": zone_value,
            "actualSecPerKm": actual,
            "status": status,
        })
    notes.sort(key=lambda n: n["sessionId"])
    return notes


# SchoenfeldEtAl2017: hypertrophy keeps rising with weekly set volume; ~10+ sets
# per muscle maximises it, and under ~5 leaves meaningful gains on the table. Sets
# are counted for every muscle an exercise targets (primary and secondary).
_STRENGTH_VOLUME_TARGET = 10
_STRENGTH_VOLUME_FLOOR = 5


def _strength_volume_note(plan: dict, exercises: dict | None) -> dict | None:
    """Weekly working sets per muscle across the plan's strength sessions, with a
    progressive-overload nudge for under-dosed muscles. None when the exercise
    library is not provided or the week has no counted strength volume."""
    if not exercises:
        return None
    sets_by_muscle: dict[str, int] = {}
    for session in _training_sessions(plan):
        if session.get("type") != "strength":
            continue
        for item in session.get("mainWork") or []:
            sets = item.get("sets")
            if not isinstance(sets, int):
                continue
            exercise = exercises.get(item.get("exerciseId")) or {}
            for muscle in exercise.get("targetMuscles") or []:
                sets_by_muscle[muscle] = sets_by_muscle.get(muscle, 0) + sets
    if not sets_by_muscle:
        return None
    under_dosed = sorted(m for m, n in sets_by_muscle.items() if n < _STRENGTH_VOLUME_TARGET)
    below_floor = sorted(m for m, n in sets_by_muscle.items() if n < _STRENGTH_VOLUME_FLOOR)
    if below_floor:
        text = (
            f"{', '.join(below_floor)} saw very little direct work this week; adding "
            "sets there is the simplest way to keep gaining. Aim toward 10 sets a week."
        )
    elif under_dosed:
        text = (
            f"{', '.join(under_dosed)} sit under the ~10 sets a week that maximise growth; "
            "a little more volume there next week would help."
        )
    else:
        text = "Every worked muscle cleared ~10 sets this week, solid volume for growth."
    return {
        "setsPerMuscle": sets_by_muscle,
        "target": _STRENGTH_VOLUME_TARGET,
        "underDosedMuscles": under_dosed,
        "text": text,
    }


def _planned_vs_actual(plan: dict, workouts: list) -> dict:
    training = _training_sessions(plan)
    logs = _logs_by_session_id(workouts)
    logged = [s for s in training if s["id"] in logs]
    full = [s for s in logged if _is_full(logs.get(s["id"]))]
    partial = [s for s in logged if logs.get(s["id"], {}).get("completion") == "partial"]
    aborted = [s for s in logged if logs.get(s["id"], {}).get("completion") == "aborted"]
    unlogged = [s for s in training if s["id"] not in logs]
    return {
        "plannedSessions": len(training),
        "loggedSessions": len(logged),
        "fullCompletions": len(full),
        "partialCompletions": len(partial),
        "abortedCompletions": len(aborted),
        "unloggedSessions": [
            {"sessionId": s["id"], "title": s.get("title"), "type": s.get("type")}
            for s in unlogged
        ],
        "meanRpe": _mean_rpe([logs[s["id"]] for s in logged]),
    }


def build(week_id: str, plan: dict, workouts: list, readiness: list,
         nutrition_days: list, targets: dict, skills_content: dict,
         baseline: dict, exercises: dict | None = None) -> dict:
    """Assemble one WeeklyReview: planned-vs-actual, bodyweight trend, pace
    notes, strength volume, and one suggested adjustment. Pure; the exercise
    library (for strength volume) is passed in, so there is no file IO."""
    from api import nutrition as nutrition_mod

    adjustment = suggest(plan, workouts, readiness, nutrition_days, targets, skills_content, baseline)

    return {
        "weekId": week_id,
        "plannedVsActual": _planned_vs_actual(plan, workouts),
        "readinessSummary": {
            "greenDays": _green_readiness_count(readiness),
            "yellowDays": sum(1 for r in readiness if r.get("status") == "yellow"),
            "redDays": _red_readiness_count(readiness),
        },
        "nutritionAdherence": _nutrition_adherence(nutrition_days, targets),
        "bodyweightTrend": nutrition_mod.rolling_weight(nutrition_days),
        "paceNotes": _pace_notes(plan, workouts, baseline),
        "strengthVolumeNote": _strength_volume_note(plan, exercises),
        "suggestedAdjustment": adjustment,
    }
