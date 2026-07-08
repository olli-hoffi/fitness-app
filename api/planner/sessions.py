"""Step 4 of the planner: assemble a concrete session from a placed slot.

Templates are chosen by domain level, exercises are filtered by joint flags and
equipment with honest substitutions, runs carry pace and heart-rate zones, and
every session gets a plain-English why plus both fallbacks. Pure logic.
"""
import copy

_LEVELS = {1: "beginner", 2: "beginner", 3: "intermediate", 4: "advanced", 5: "advanced"}

_TYPE_DOMAIN = {
    "strength": "strength",
    "run-easy": "runningEndurance",
    "run-long": "runningEndurance",
    "run-intervals": "runningEndurance",
    "run-mp": "runningEndurance",
    "skill": "calisthenicsSkill",
    "mobility": "mobility",
    "recovery": "recovery",
}

# Marathon long-run progression: lengthen the long run through base->build->peak,
# capped near 3.5 h to stay under Pfitzinger's ~24 mi ceiling. Advanced Marathoning.
_MARATHON_LONG_RUN_FACTOR = {"base": 1.0, "build": 1.15, "peak": 1.25}
_MARATHON_LONG_RUN_CAP_SECONDS = round(3.5 * 3600)


def _apply_marathon_long_run(items: list, block_type: str) -> None:
    factor = _MARATHON_LONG_RUN_FACTOR.get(block_type)
    if not factor:
        return
    for item in items:
        if isinstance(item.get("timeSeconds"), int):
            item["timeSeconds"] = min(
                round(item["timeSeconds"] * factor), _MARATHON_LONG_RUN_CAP_SECONDS
            )

# Daniels pace zone -> heart-rate zone number (Karvonen zones from the baseline)
_PACE_TO_HR = {"E": 2, "M": 3, "T": 4, "I": 5, "R": 5}

_DURATION_MIN = {"short": 30, "medium": 60, "long": 90}

_INTENSITY_ROLE = {
    "hard": "one of the week's hard sessions",
    "moderate": "a moderate session",
    "easy": "an easy session",
}


def level_for(session_type: str, baseline: dict) -> str:
    """Template level from the matching domain level: 1-2 beginner,
    3 intermediate, 4-5 advanced."""
    domain = _TYPE_DOMAIN.get(session_type, "strength")
    level = (baseline.get("domains", {}).get(domain) or {}).get("level", 2)
    return _LEVELS.get(level, "beginner")


def _passes(exercise: dict, joint_flags: set, equipment: list | None) -> bool:
    if set(exercise.get("contraindications") or []) & joint_flags:
        return False
    if equipment:
        needed = set(exercise.get("equipment") or []) - {"none", "treadmill-or-outdoors"}
        if not needed <= set(equipment):
            return False
    return True


def resolve_exercise(ex_id: str, exercises: dict, joint_flags: set,
                     equipment: list | None) -> tuple[str | None, str | None]:
    """Return (usable exercise id, note). The id is the original when it passes,
    the first passing substitution otherwise, or None when nothing fits."""
    exercise = exercises.get(ex_id)
    if exercise is None:
        return None, f"unknown exercise {ex_id}"
    if _passes(exercise, joint_flags, equipment):
        return ex_id, None
    for sub_id in exercise.get("substitutions") or []:
        sub = exercises.get(sub_id)
        if sub and _passes(sub, joint_flags, equipment):
            reason = "joint comfort" if set(exercise.get("contraindications") or []) & joint_flags else "your equipment"
            return sub_id, f"Swapped in for {exercise['name']} to respect {reason}."
    return None, f"no safe substitute for {exercise['name']}"


def _filter_id_list(ids: list, exercises: dict, joint_flags: set,
                    equipment: list | None) -> tuple[list, int]:
    kept, swaps = [], 0
    for ex_id in ids or []:
        resolved, note = resolve_exercise(ex_id, exercises, joint_flags, equipment)
        if resolved is None:
            continue  # warmup and cooldown items drop quietly
        if resolved != ex_id:
            swaps += 1
        if resolved not in kept:
            kept.append(resolved)
    return kept, swaps


def _filter_main_work(items: list, exercises: dict, joint_flags: set,
                      equipment: list | None, warnings: list,
                      session_title: str) -> tuple[list, int]:
    kept, swaps = [], 0
    for item in copy.deepcopy(items or []):
        resolved, note = resolve_exercise(item["exerciseId"], exercises, joint_flags, equipment)
        if resolved is None:
            warnings.append(
                f"Dropped {exercises.get(item['exerciseId'], {}).get('name', item['exerciseId'])} "
                f"from {session_title}: {note}."
            )
            continue
        if resolved != item["exerciseId"]:
            item["substitutedFor"] = item["exerciseId"]
            item["note"] = note
            item["exerciseId"] = resolved
            swaps += 1
        kept.append(item)
    return kept, swaps


def _attach_run_zones(items: list, baseline: dict) -> None:
    pace_zones = baseline.get("paceZones")
    hr_zones = {z["zone"]: z for z in baseline.get("hrZones") or []}
    for item in items:
        zone_name = item.get("paceZone")
        if not zone_name:
            continue
        item["paceSecondsPerKm"] = (pace_zones or {}).get(zone_name)
        hr_number = _PACE_TO_HR.get(zone_name, 2)
        item["hrZone"] = hr_zones.get(hr_number)


# Event taper (not a deload): cut volume progressively as the race nears while
# holding intensity. Keyed by weeks until the event. Advanced Marathoning: about
# -20 / -40 / -60 percent over a three-week taper.
_TAPER_VOLUME_BY_WEEKS_OUT = {3: 0.80, 2: 0.60, 1: 0.40}


def _apply_volume_factor(items: list, factor: float) -> None:
    """Scale training volume. Multi-set work loses sets; single-set timed work
    (runs, holds) loses duration, so a taper actually shortens a run."""
    for item in items:
        sets = item.get("sets")
        if isinstance(sets, int) and sets > 1:
            item["sets"] = max(1, round(sets * factor))
        elif isinstance(item.get("timeSeconds"), int) and (sets is None or sets == 1):
            item["timeSeconds"] = max(60, round(item["timeSeconds"] * factor))


def _why(slot: dict, template: dict, block_type: str, day: str, swaps: int) -> str:
    bits = [f"Planned as {_INTENSITY_ROLE.get(slot['intensity'], 'a session')} in a {block_type} week."]
    if slot.get("anchor"):
        bits.append(f"Anchored on {day}, your long-session day.")
    bits.append(template["purpose"])
    if slot.get("softened"):
        bits.append("Eased from its usual intensity to fit this week's recovery budget.")
    if block_type == "deload":
        bits.append("Volume is trimmed on purpose; leaving the gym fresh is the goal.")
    if block_type == "taper":
        bits.append("Taper week: volume trimmed but intensity held, so you arrive fresh and sharp.")
    if block_type == "return-to-training":
        bits.append("Kept deliberately gentle while you return to training.")
    if swaps:
        bits.append("Some exercises were swapped to fit your joints and equipment; the notes say which.")
    return " ".join(bits)


def assemble(placed: dict, baseline: dict, content_bundle: dict, selection: dict,
             joint_flags: set, warnings: list) -> dict:
    """Turn a placed slot into a full session dict (id is added by the caller)."""
    slot, day, date = placed["slot"], placed["day"], placed["date"]
    exercises = content_bundle["exercises"]
    equipment = baseline.get("equipment")
    block_type = selection["blockType"]

    level = level_for(slot["type"], baseline)
    candidates = content_bundle["templates"][slot["type"]]
    template = next(
        (t for t in candidates if t["level"] == level), candidates[0]
    )

    warmup, warm_swaps = _filter_id_list(template.get("warmup"), exercises, joint_flags, equipment)
    cooldown, cool_swaps = _filter_id_list(template.get("cooldown"), exercises, joint_flags, equipment)
    main_work, main_swaps = _filter_main_work(
        template.get("mainWork"), exercises, joint_flags, equipment, warnings, template["title"]
    )

    volume_factor = None
    if selection["deload"] or selection["returnToTraining"]:
        volume_factor = (selection["skeleton"].get("deloadVariant") or {}).get("volumeFactor", 0.55)
        _apply_volume_factor(main_work, volume_factor)
    elif selection.get("taper"):
        # Deeper cut as the event nears; intensity stays (no softening in cap_hard).
        weeks_out = selection["blockPosition"]["of"]
        volume_factor = _TAPER_VOLUME_BY_WEEKS_OUT.get(weeks_out, 0.5)
        _apply_volume_factor(main_work, volume_factor)
    elif baseline["primaryMode"] == "marathon" and slot["type"] == "run-long":
        _apply_marathon_long_run(main_work, block_type)

    if slot["type"].startswith("run"):
        _attach_run_zones(main_work, baseline)

    fallbacks = {}
    for key in ("fallbackYellow", "fallbackRed"):
        fallback = copy.deepcopy(template.get(key) or {})
        fb_main, _ = _filter_main_work(
            fallback.get("mainWork"), exercises, joint_flags, equipment, warnings,
            f"{template['title']} ({key})",
        )
        fallback["mainWork"] = fb_main
        if slot["type"].startswith("run"):
            _attach_run_zones(fb_main, baseline)
        fallbacks[key] = fallback

    swaps = warm_swaps + cool_swaps + main_swaps
    return {
        "date": date,
        "day": day,
        "type": slot["type"],
        "title": template["title"],
        "purpose": template["purpose"],
        "intensity": slot["intensity"],
        "durationClass": slot["durationClass"],
        "durationMin": _DURATION_MIN.get(slot["durationClass"], 60),
        "anchor": bool(slot.get("anchor")),
        "required": bool(slot.get("required")),
        "level": level,
        "warmup": warmup,
        "mainWork": main_work,
        "skillBlock": None,
        "cooldown": cooldown,
        "fallbackYellow": fallbacks["fallbackYellow"],
        "fallbackRed": fallbacks["fallbackRed"],
        "why": _why(slot, template, block_type, day, swaps),
        "status": "planned",
        "substitutionCount": swaps,
    }


def rest_session(day: str, date: str, is_rest_day: bool) -> dict:
    if is_rest_day:
        why = (
            f"You picked {day} as your rest day. Rest is where training turns into "
            "progress; keeping it free is part of the plan."
        )
        title = "Rest day"
    else:
        why = (
            "No session scheduled. A free day keeps the week sustainable; an easy "
            "walk or some stretching is always welcome."
        )
        title = "Free day"
    return {
        "date": date,
        "day": day,
        "type": "rest",
        "title": title,
        "purpose": "Recover and absorb the week's training.",
        "intensity": "rest",
        "durationClass": None,
        "durationMin": 0,
        "anchor": False,
        "required": False,
        "level": None,
        "warmup": [],
        "mainWork": [],
        "skillBlock": None,
        "cooldown": [],
        "fallbackYellow": None,
        "fallbackRed": None,
        "why": why,
        "status": "planned",
        "substitutionCount": 0,
    }
