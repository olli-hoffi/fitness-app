"""Steps 2 and 3 of the planner: hard-session capping and day placement.

Also owns move_session, since a move re-checks the same placement invariants.
Pure logic, no IO, no clock.
"""
import copy
import datetime

DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

_INTENSITY_RANK = {"easy": 0, "moderate": 1, "hard": 2}

# Running-primary modes whose weeks follow a polarized ~80/20 distribution.
_RUNNING_MODES = {"running-event", "running-base", "marathon"}


def _polarized_quality_cap(baseline: dict, selection: dict) -> int | None:
    """Polarized ~80/20 (StogglSperlich2015): at most two hard endurance quality
    sessions per week, three only in a peak block. Running-primary modes only;
    None when the rule does not apply."""
    if baseline["primaryMode"] not in _RUNNING_MODES:
        return None
    return 3 if selection["blockType"] == "peak" else 2


def date_for(day_token: str, week_start: datetime.date) -> datetime.date:
    """The occurrence of a weekday token inside [week_start, week_start + 6]."""
    offset = (DAY_ORDER.index(day_token) - week_start.weekday()) % 7
    return week_start + datetime.timedelta(days=offset)


def _soften(slot: dict, to: str) -> None:
    slot["intensity"] = to
    slot["softened"] = True
    # a hard interval day softened all the way down becomes an easy run
    if to == "easy" and slot["type"] == "run-intervals":
        slot["type"] = "run-easy"


def apply_priority_mix(slots: list[dict], baseline: dict) -> str | None:
    """Hybrid only: priorityMix > 60 converts one run slot to strength,
    < 40 converts one strength slot to a quality run. Runs before capping."""
    if baseline["primaryMode"] != "hybrid":
        return None
    mix = baseline.get("priorityMix")
    if mix is None:
        return None
    if mix > 60:
        candidate = next(
            (s for s in slots if s["type"].startswith("run") and not s.get("anchor")),
            None,
        )
        if candidate:
            candidate["type"] = "strength"
            candidate["intensity"] = "moderate"
            return (
                f"Priority mix {mix} leans strength: one run slot becomes a moderate "
                "strength session."
            )
    elif mix < 40:
        candidate = next(
            (s for s in slots if s["type"] == "strength" and not s.get("anchor")),
            None,
        )
        if candidate:
            candidate["type"] = "run-intervals"
            return (
                f"Priority mix {mix} leans running: one strength slot becomes a "
                "quality run."
            )
    return None


def cap_hard(slots: list[dict], baseline: dict, selection: dict,
             accepted_adjustment: dict | None = None) -> str:
    """Enforce the hard-session budget. Drop optional hard slots first, then
    soften required ones to moderate; minimum viable slots are never dropped.

    An accepted reduce-hard review adjustment lowers the week's hard count
    below what the skeleton would otherwise schedule, so accepting it visibly
    changes the next plan."""
    minimum_viable = set(selection["skeleton"].get("minimumViable") or [])
    notes = []

    if selection["stripHard"]:
        for slot in slots:
            if slot["intensity"] != "easy":
                _soften(slot, "easy")
        notes.append("all sessions set to easy this week")
        return "Hard sessions removed: " + "; ".join(notes) + "."

    if selection["deload"]:
        max_intensity = (selection["skeleton"].get("deloadVariant") or {}).get(
            "maxIntensity", "moderate"
        )
        capped = 0
        for slot in slots:
            if _INTENSITY_RANK[slot["intensity"]] > _INTENSITY_RANK[max_intensity]:
                _soften(slot, max_intensity)
                capped += 1
        if capped:
            notes.append(f"deload caps intensity at {max_intensity} ({capped} slot(s) eased)")

    cap = baseline["capacity"]["maxHardSessionsPerWeek"]
    cap_notes = []
    if baseline.get("planningConfidence") == "low" and cap > 0:
        cap = max(1, cap - 1)
        cap_notes.append("low planning confidence lowers the cap by one")
    if baseline.get("recoveryProfile", {}).get("recoveryStatus") == "yellow" and cap > 0:
        cap = max(1, cap - 1)
        cap_notes.append("yellow recovery lowers the cap by one")
    if accepted_adjustment and accepted_adjustment.get("type") == "reduce-hard":
        by = int(accepted_adjustment.get("by") or 1)
        planned_hard = len([s for s in slots if s["intensity"] == "hard"])
        if by > 0 and planned_hard > 0:
            cap = min(cap, max(0, planned_hard - by))
            cap_notes.append(
                f"your accepted review adjustment eases {by} hard session(s) this week"
            )

    quality_cap = _polarized_quality_cap(baseline, selection)
    if quality_cap is not None:
        cap = min(cap, quality_cap)
        cap_notes.append(f"polarized ~80/20 endurance keeps quality sessions to {cap}")

    def hard_slots():
        return [s for s in slots if s["intensity"] == "hard"]

    dropped, softened = [], []
    while len(hard_slots()) > cap:
        optional = next(
            (
                s
                for s in hard_slots()
                if not s.get("required") and s["origIndex"] not in minimum_viable
            ),
            None,
        )
        if optional is not None:
            slots.remove(optional)
            dropped.append(optional["type"])
            continue
        softenable = sorted(
            hard_slots(),
            key=lambda s: (s["origIndex"] in minimum_viable, bool(s.get("anchor"))),
        )[0]
        _soften(softenable, "moderate")
        softened.append(softenable["type"])

    parts = [f"hard sessions capped at {cap}"]
    parts += cap_notes
    if dropped:
        parts.append(f"dropped optional {', '.join(dropped)} slot(s)")
    if softened:
        parts.append(f"softened {', '.join(softened)} to moderate")
    if notes:
        parts = notes + parts
    return "; ".join(parts).capitalize() + "."


def _fit_to_days(slots: list[dict], day_count: int, minimum_viable: set) -> list[str]:
    """Trim the slot list to the available days: optional and easy work goes
    first, minimum viable slots never."""
    trimmed = []

    def droppable():
        candidates = [s for s in slots if s["origIndex"] not in minimum_viable]
        candidates.sort(
            key=lambda s: (bool(s.get("required")), _INTENSITY_RANK[s["intensity"]])
        )
        return candidates

    while len(slots) > day_count:
        candidates = droppable()
        if not candidates:
            # fewer days than the minimum viable week: keep the earliest slots
            victim = slots[-1]
        else:
            victim = candidates[0]
        slots.remove(victim)
        trimmed.append(victim["type"])
    return trimmed


def place(slots: list[dict], baseline: dict, week_start: datetime.date,
          selection: dict) -> tuple[list[dict], str, list[str]]:
    """Assign each surviving slot a day: anchor on longSessionDay, never the
    rest day, hard days spaced apart when the day count allows."""
    capacity = baseline["capacity"]
    rest_day = capacity["restDay"]
    long_day = capacity["longSessionDay"]
    warnings = []
    notes = []

    available = [d for d in DAY_ORDER if d in capacity["trainingDays"] and d != rest_day]
    if long_day != rest_day and long_day not in available:
        available.append(long_day)
        available.sort(key=DAY_ORDER.index)
        notes.append(f"{long_day} added for the long session")

    minimum_viable = set(selection["skeleton"].get("minimumViable") or [])
    trimmed = _fit_to_days(slots, len(available), minimum_viable)
    if trimmed:
        notes.append(f"trimmed {', '.join(trimmed)} to fit {len(available)} training day(s)")
    if len(available) <= len(minimum_viable):
        warnings.append(
            "Your day budget supports only the minimum viable week; every scheduled "
            "session counts double."
        )

    assignment: dict[str, dict] = {}

    anchor = next((s for s in slots if s.get("anchor")), None)
    if anchor is not None:
        if long_day in available:
            assignment[long_day] = anchor
        else:
            warnings.append(
                "Your long-session day clashes with the rest day; the anchor session "
                "moved to another training day."
            )

    def free_days():
        return [d for d in available if d not in assignment]

    hard_days = [d for d, s in assignment.items() if s["intensity"] == "hard"]
    for slot in [s for s in slots if s["intensity"] == "hard" and s is not anchor]:
        if not free_days():
            break
        best = max(
            free_days(),
            key=lambda d: (
                min(
                    (abs(DAY_ORDER.index(d) - DAY_ORDER.index(h)) for h in hard_days),
                    default=len(DAY_ORDER),
                ),
                -DAY_ORDER.index(d),
            ),
        )
        assignment[best] = slot
        hard_days.append(best)

    remaining = [s for s in slots if s not in assignment.values()]
    for slot in remaining:
        days = free_days()
        if not days:
            break
        assignment[days[0]] = slot

    placed = [
        {
            "slot": assignment[d],
            "day": d,
            "date": date_for(d, week_start).isoformat(),
        }
        for d in DAY_ORDER
        if d in assignment
    ]

    # Concurrent-training interference (ConcurrentTraining2022): keep hard endurance
    # off the day next to hard strength; the generic hard-day spacing usually does
    # this, so here we confirm it or flag the unavoidable clash.
    hard_run_days = [
        d for d, s in assignment.items()
        if s["intensity"] == "hard" and s["type"].startswith("run")
    ]
    hard_strength_days = [
        d for d, s in assignment.items()
        if s["intensity"] == "hard" and s["type"] == "strength"
    ]
    if hard_run_days and hard_strength_days:
        adjacent = any(
            abs(DAY_ORDER.index(r) - DAY_ORDER.index(s)) == 1
            for r in hard_run_days
            for s in hard_strength_days
        )
        if adjacent:
            warnings.append(
                "A hard run and a hard strength day sit back to back; put an easy day "
                "between them if you can, to limit the concurrent-training interference effect."
            )
        else:
            notes.append("hard run and strength spaced to limit concurrent-training interference")

    if hard_days:
        notes.insert(0, f"hard days on {', '.join(sorted(hard_days, key=DAY_ORDER.index))}")
    if anchor is not None and long_day in assignment:
        notes.insert(0, f"anchor session on {long_day}")
    if not notes:
        notes.append(f"sessions placed across {', '.join(d for d in available if d in assignment)}")
    line = "Placement: " + "; ".join(notes) + f". Rest day {rest_day} stays free."
    return placed, line, warnings


def move_session(plan: dict, session_id: str, new_date: str, baseline: dict) -> dict:
    """Move one session to another day of the same week, preserving invariants.

    Raises ValueError with a human-readable reason when the move would land on
    the rest day, a non-training day, an occupied day, or outside the week.
    """
    plan = copy.deepcopy(plan)
    session = next((s for s in plan["sessions"] if s["id"] == session_id), None)
    if session is None:
        raise ValueError(f"No session with id {session_id} in this plan.")
    if session["type"] == "rest":
        raise ValueError("Rest days move by themselves; move a training session instead.")

    try:
        target = datetime.date.fromisoformat(new_date)
    except ValueError:
        raise ValueError(f"{new_date} is not a valid date (expected YYYY-MM-DD).")

    week_start = datetime.date.fromisoformat(plan["weekStart"])
    if not (0 <= (target - week_start).days <= 6):
        raise ValueError(
            f"{new_date} is outside this plan week ({plan['weekStart']} onward); "
            "regenerate the week instead of moving across weeks."
        )

    day = DAY_ORDER[target.weekday()]
    capacity = baseline["capacity"]
    if day == capacity["restDay"]:
        raise ValueError(
            f"{day} is your rest day. Keeping it free is part of the plan; "
            "pick another training day."
        )
    allowed = set(capacity["trainingDays"]) | {capacity["longSessionDay"]}
    if day not in allowed:
        raise ValueError(
            f"{day} is not one of your training days. Pick one of: "
            f"{', '.join(capacity['trainingDays'])}."
        )

    occupant = next(
        (
            s
            for s in plan["sessions"]
            if s["date"] == new_date and s["id"] != session_id and s["type"] != "rest"
        ),
        None,
    )
    if occupant is not None:
        raise ValueError(
            f"{day} already has {occupant['title']} scheduled; move that first or "
            "pick a free day."
        )

    old_date, old_day = session["date"], session["day"]
    placeholder = next(
        (s for s in plan["sessions"] if s["date"] == new_date and s["type"] == "rest"),
        None,
    )
    session["date"], session["day"] = new_date, day
    if placeholder is not None:
        placeholder["date"], placeholder["day"] = old_date, old_day

    hard_neighbours = [
        s
        for s in plan["sessions"]
        if s["type"] != "rest"
        and s["intensity"] == "hard"
        and s["id"] != session_id
        and abs(datetime.date.fromisoformat(s["date"]).toordinal() - target.toordinal()) == 1
    ]
    if session["intensity"] == "hard" and hard_neighbours:
        plan["planWarnings"].append(
            f"Two hard sessions now sit back to back ({day} and its neighbour); "
            "fine occasionally, watch your recovery."
        )

    plan["sessions"].sort(key=lambda s: s["date"])
    plan["explanations"].append(f"Moved {session['title']} from {old_day} to {day} at your request.")
    return plan
