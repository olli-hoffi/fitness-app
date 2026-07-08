"""The rule planner: baseline + week start + context + content -> WeeklyPlan.

Order of operations (each step appends one line to explanations, so the plan
reads as a rule trace):

1. skeletons.select: skeleton by primaryMode, block sequence and forced states.
2. adjustments: hybrid priority tilt, then cap hard slots at the budget.
3. adjustments.place: fit slots to the training days, anchor the long session.
4. sessions.assemble: templates, substitutions, pace and HR zones, fallbacks.
5. skills.insert: primary skill opens sessions, secondary gets skill blocks.
6. Emit planWarnings.

Pure logic throughout: no file IO, no clock reads.
"""
import datetime

from api.planner import adjustments, sessions, skeletons, skills

_ADAPTATION_TARGETS = {
    "hybrid": "Concurrent strength and endurance",
    "running-event": "Race-specific running fitness",
    "running-base": "Aerobic base and running durability",
    "marathon": "Marathon-specific endurance and race execution",
    "strength": "Maximal strength",
    "calisthenics-skill": "Skill acquisition and bodyweight strength",
    "body-composition": "Body composition change with strength retention",
    "recovery": "Recovery and restoration",
    "maintenance": "Fitness maintenance with a minimal dose",
}


def _adaptation_target(baseline: dict, block_type: str) -> str:
    if block_type == "deload":
        return "Recovery and absorption of recent training"
    if block_type == "taper":
        return "Sharpening and freshening for your event"
    if block_type == "return-to-training":
        return "A careful return to training"
    return _ADAPTATION_TARGETS.get(baseline["primaryMode"], "General fitness")


def generate_plan(baseline: dict, week_start: datetime.date, context: dict,
                  content_bundle: dict) -> dict:
    """Build one WeeklyPlan. See the module docstring for the rule order."""
    explanations: list[str] = []
    warnings: list[str] = []
    week_id = week_start.isoformat()

    # step 1: skeleton, block sequence, forced states
    selection = skeletons.select(baseline, context, content_bundle["skeletons"], week_start)
    explanations.append(selection["explanation"])

    slots = [dict(s, origIndex=i) for i, s in enumerate(selection["skeleton"]["slots"])]

    # step 2: priority tilt (hybrid), then the hard-session budget, tightened
    # by an accepted review adjustment when there is one.
    last_review = context.get("lastReviewDecision") or {}
    applied_adjustment = skeletons._accepted_adjustment(last_review)
    tilt_note = adjustments.apply_priority_mix(slots, baseline)
    cap_note = adjustments.cap_hard(slots, baseline, selection, applied_adjustment)
    explanations.append(f"{tilt_note} {cap_note}" if tilt_note else cap_note)

    # step 3: place slots on training days
    placed, place_note, place_warnings = adjustments.place(slots, baseline, week_start, selection)
    warnings.extend(place_warnings)
    explanations.append(place_note)

    # step 4: assemble sessions from templates and the exercise library
    joint_flags = {
        flag
        for profile in baseline.get("skillProfiles") or []
        for flag in profile.get("jointFlags") or []
    }
    week_sessions = [
        sessions.assemble(p, baseline, content_bundle, selection, joint_flags, warnings)
        for p in placed
    ]
    swap_count = sum(s["substitutionCount"] for s in week_sessions)
    levels = sorted({s["level"] for s in week_sessions if s["level"]})
    assemble_note = (
        f"Sessions assembled at {', '.join(levels) if levels else 'default'} level"
    )
    if swap_count:
        assemble_note += f"; {swap_count} exercise(s) swapped for joints or equipment"
    explanations.append(assemble_note + ".")

    # step 5: skill work
    explanations.append(skills.insert(week_sessions, baseline, content_bundle, warnings))

    # fill the remaining days of the week with deliberate rest
    used_dates = {s["date"] for s in week_sessions}
    rest_day = baseline["capacity"]["restDay"]
    for offset in range(7):
        date = (week_start + datetime.timedelta(days=offset)).isoformat()
        if date in used_dates:
            continue
        day = adjustments.DAY_ORDER[
            datetime.date.fromisoformat(date).weekday()
        ]
        week_sessions.append(sessions.rest_session(day, date, day == rest_day))
    week_sessions.sort(key=lambda s: s["date"])
    for index, session in enumerate(week_sessions, start=1):
        session["id"] = f"{week_id}-{index}"

    # step 6: warnings
    if warnings:
        explanations.append(f"{len(warnings)} warning(s) noted; see planWarnings.")
    else:
        explanations.append("No warnings this week.")

    return {
        "weekId": week_id,
        "weekStart": week_id,
        "blockType": selection["blockType"],
        "blockPosition": selection["blockPosition"],
        "mainAdaptationTarget": _adaptation_target(baseline, selection["blockType"]),
        "sessions": week_sessions,
        "planWarnings": warnings,
        "explanations": explanations,
        "appliedAdjustment": applied_adjustment,
    }


move_session = adjustments.move_session

__all__ = ["generate_plan", "move_session"]
