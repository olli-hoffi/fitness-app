"""Step 1 of the planner: pick the week skeleton and settle block type and position.

Pure logic. Content is passed in, never loaded here; all time inputs arrive as
arguments (week_start, context), never from the clock.
"""
import datetime
import math


def _adherence_high(decision: dict | None) -> bool:
    """High adherence in the last accepted review, tolerant of two shapes."""
    if not decision:
        return False
    adherence = decision.get("adherence")
    if isinstance(adherence, str):
        return adherence == "high"
    if isinstance(adherence, dict):
        planned = adherence.get("planned") or 0
        done = adherence.get("done") or 0
        return planned > 0 and done / planned >= 0.8
    return False


def _accepted_adjustment(decision: dict | None) -> dict | None:
    if not decision:
        return None
    if decision.get("decision") not in ("accepted", "edited"):
        return None
    adjustment = decision.get("acceptedAdjustment") or decision.get("finalAdjustment")
    return adjustment if isinstance(adjustment, dict) else None


def _adjustment_says_deload(decision: dict | None) -> bool:
    adjustment = _accepted_adjustment(decision)
    if not adjustment:
        return False
    blob = " ".join(str(v) for v in adjustment.values()).lower()
    return adjustment.get("type") == "deload" or "deload" in blob


def _event_sequence(weeks_to_event: int) -> list[str]:
    """Count back from the event: up to a 3-week taper (its own block type, not a
    deload), up to 2 peak weeks, 40 percent of the remainder as build, the rest as
    base. The taper holds intensity and cuts volume; a deload cuts both."""
    weeks = max(1, weeks_to_event)
    taper = min(3, weeks)
    peak = min(2, max(0, weeks - taper))
    remainder = weeks - taper - peak
    build = math.ceil(remainder * 0.4)
    base = remainder - build
    return ["base"] * base + ["build"] * build + ["peak"] * peak + ["taper"] * taper


def _marathon_sequence(weeks_to_event: int) -> list[str]:
    """Advanced Marathoning count-back: a long endurance base, a lactate-threshold
    build, a race-prep peak (marathon-pace + VO2 work), then a 3-week taper."""
    weeks = max(1, weeks_to_event)
    taper = min(3, weeks)
    peak = min(3, max(0, weeks - taper))
    remainder = weeks - taper - peak
    build = math.ceil(remainder * 0.45)
    base = remainder - build
    return ["base"] * base + ["build"] * build + ["peak"] * peak + ["taper"] * taper


# Marathon block type -> the Advanced Marathoning mesocycle it stands for.
_MARATHON_MESOCYCLE = {
    "base": "endurance base",
    "build": "lactate-threshold build",
    "peak": "race preparation",
    "taper": "taper",
    "deload": "recovery",
}


def _phase_position(sequence: list[str], index: int) -> tuple[int, int]:
    """Week n of m within the consecutive run of the same block type."""
    block = sequence[index]
    start = index
    while start > 0 and sequence[start - 1] == block:
        start -= 1
    end = index
    while end + 1 < len(sequence) and sequence[end + 1] == block:
        end += 1
    return index - start + 1, end - start + 1


def select(baseline: dict, context: dict, skeletons_content: dict,
           week_start: datetime.date) -> dict:
    """Pick the skeleton by primaryMode, compute the block sequence, and decide
    forced states (return-to-training, deload). Returns one explanation line."""
    mode = baseline["primaryMode"]
    skeleton = skeletons_content[mode]
    plan_history = context.get("planHistory") or []

    event = baseline.get("event") or {}
    event_iso = event.get("dateISO")
    if mode in ("running-event", "marathon") and event_iso:
        event_date = datetime.date.fromisoformat(event_iso)
        weeks_to_event = math.ceil((event_date - week_start).days / 7)
        if weeks_to_event >= 1:
            if mode == "marathon":
                sequence = _marathon_sequence(weeks_to_event)
                source = f"Advanced Marathoning count-back from your event on {event_iso}"
            else:
                sequence = _event_sequence(weeks_to_event)
                source = f"counted back from your event on {event_iso}"
            index = 0
        else:
            sequence = skeleton.get("blockCycle") or ["base"]
            index = len(plan_history) % len(sequence)
            source = "event date has passed, back on the rolling cycle"
    else:
        sequence = skeleton.get("blockCycle") or ["base"]
        index = len(plan_history) % len(sequence)
        source = "rolling cycle"

    block_type = sequence[index]
    week_in_block, block_length = _phase_position(sequence, index)

    reasons = []
    if mode == "recovery":
        block_type = "recovery"
        week_in_block, block_length = 1, 1
        reasons.append("recovery mode keeps every session easy")

    deload_forced = False
    if block_type not in ("deload", "recovery", "taper"):
        weeks_since_deload = context.get("weeksSinceDeload") or 0
        decision = context.get("lastReviewDecision")
        if weeks_since_deload >= 6 and _adherence_high(decision):
            deload_forced = True
            reasons.append(
                f"deload earned: {weeks_since_deload} weeks since the last one with high adherence"
            )
        elif _adjustment_says_deload(decision):
            deload_forced = True
            reasons.append("deload requested in your accepted review adjustment")
    if deload_forced:
        block_type = "deload"
        week_in_block, block_length = 1, 1

    return_to_training = False
    if baseline.get("forceBlockType"):
        block_type = baseline["forceBlockType"]
        return_to_training = block_type == "return-to-training"
        week_in_block, block_length = 1, 1
        flags = ", ".join(baseline.get("safetyFlags") or []) or "safety flags"
        reasons.append(f"safety first ({flags}); hard work removed until this clears")

    strip_hard = (
        return_to_training
        or baseline.get("recoveryProfile", {}).get("recoveryStatus") == "red"
    )
    if strip_hard and not return_to_training:
        reasons.append("red recovery status removes hard work this week")

    if mode == "marathon":
        mesocycle = _MARATHON_MESOCYCLE.get(block_type)
        if mesocycle:
            reasons.append(f"marathon mesocycle: {mesocycle}")

    line = (
        f"Week type: {block_type} (week {week_in_block} of {block_length} in block, {source}); "
        f"{mode} skeleton."
    )
    if reasons:
        line += " " + "; ".join(reasons).capitalize() + "."

    return {
        "skeleton": skeleton,
        "blockType": block_type,
        "blockPosition": {"week": week_in_block, "of": block_length, "sequence": sequence},
        "deload": block_type == "deload",
        "taper": block_type == "taper",
        "returnToTraining": return_to_training,
        "stripHard": strip_hard,
        "explanation": line,
    }
