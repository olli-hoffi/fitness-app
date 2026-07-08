"""Planner tests: invariants across a mode x recovery x schedule grid plus targeted rules.

Uses the real seeded content bundle. Baselines are built directly in the same shape
interpreter.interpret produces, so each case controls capacity and recovery exactly.
"""
import datetime

import pytest

from api import content, planner
from api.planner import skeletons

BUNDLE = {
    "exercises": content.load_exercises(),
    "skills": content.load_skills(),
    "skeletons": content.load_skeletons(),
    "templates": content.load_templates(),
}

WEEK_START = datetime.date(2026, 7, 6)  # a Monday
DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

MODES = [
    "hybrid", "running-event", "running-base", "strength",
    "calisthenics-skill", "body-composition", "recovery", "maintenance", "marathon",
]

DOMAINS = (
    "strength", "hypertrophyOrPhysique", "runningEndurance", "speedOrPower",
    "mobility", "calisthenicsSkill", "recovery", "nutritionConsistency", "bodyMaintenance",
)

SCHEDULES = {
    "3day": {"trainingDays": ["mon", "wed", "sat"], "longSessionDay": "sat", "restDay": "sun"},
    "5day": {"trainingDays": ["mon", "tue", "thu", "fri", "sat"], "longSessionDay": "sat", "restDay": "sun"},
}

PULL_UP_NODE = BUNDLE["skills"]["pull-up-line"]["nodes"][0]["id"]
HANDSTAND_NODE = BUNDLE["skills"]["handstand"]["nodes"][0]["id"]


def date_for(day_token):
    return (WEEK_START + datetime.timedelta(days=DAY_ORDER.index(day_token))).isoformat()


def make_baseline(mode="hybrid", recovery="green", schedule="5day", **overrides):
    sched = SCHEDULES[schedule]
    baseline = {
        "primaryMode": mode,
        "domains": {
            d: {"level": 3, "evidence": "self-estimate at onboarding", "limiter": None}
            for d in DOMAINS
        },
        "capacity": {
            "maxHardSessionsPerWeek": 2,
            "trainingDays": list(sched["trainingDays"]),
            "longSessionDay": sched["longSessionDay"],
            "restDay": sched["restDay"],
        },
        "recoveryProfile": {
            "recoveryStatus": recovery,
            "sleepDuration": 7.5,
            "sleepQuality": "good",
            "stressLevel": "low",
            "sorenessPattern": "low",
            "painStatus": "none",
            "lastDeloadISO": None,
        },
        "skillProfiles": [
            {
                "skillId": "pull-up-line",
                "currentNodeId": PULL_UP_NODE,
                "priority": "secondary",
                "weeklyFrequency": 2,
                "jointFlags": [],
                "bestNotes": "",
                "limiter": None,
            },
        ],
        "safetyFlags": [],
        "nutritionTargets": {},
        "nutritionProfile": {},
        "paceZones": {"E": 300, "M": 270, "T": 255, "I": 235, "R": 220},
        "hrZones": [{"zone": i, "lo": 90 + i * 10, "hi": 100 + i * 10} for i in range(1, 6)],
        "priorityMix": 50 if mode == "hybrid" else None,
        "planningConfidence": "high",
        "preferences": {},
    }
    baseline.update(overrides)
    return baseline


def make_context(**overrides):
    ctx = {
        "lastReviewDecision": None,
        "recentReadiness": [],
        "weeksSinceDeload": 2,
        "planHistory": [],
    }
    ctx.update(overrides)
    return ctx


def workout_sessions(plan):
    return [s for s in plan["sessions"] if s["type"] != "rest"]


def all_exercise_ids(plan):
    ids = []
    for s in workout_sessions(plan):
        ids += s.get("warmup") or []
        ids += s.get("cooldown") or []
        for item in s.get("mainWork") or []:
            ids.append(item["exerciseId"])
        for fb in (s.get("fallbackYellow"), s.get("fallbackRed")):
            for item in (fb or {}).get("mainWork") or []:
                ids.append(item["exerciseId"])
        block = s.get("skillBlock")
        if block:
            for key in ("drill", "regression", "progression"):
                drill = block.get(key)
                if drill:
                    ids.append(drill["exerciseId"])
    return ids


def check_invariants(plan, baseline):
    capacity = baseline["capacity"]
    sessions = workout_sessions(plan)
    assert sessions, "plan has no workout sessions"

    # hard session count never exceeds the baseline cap
    hard = [s for s in sessions if s["intensity"] == "hard"]
    assert len(hard) <= capacity["maxHardSessionsPerWeek"]

    for s in sessions:
        # nothing on the rest day, sessions only on training days
        assert s["day"] != capacity["restDay"]
        assert s["day"] in capacity["trainingDays"]
        # every non-rest session is fully explained and has both fallbacks
        assert s.get("purpose")
        assert s.get("why")
        assert s.get("fallbackYellow")
        assert s.get("fallbackRed")
        assert s["id"].startswith(f"{plan['weekId']}-")

    # every referenced exercise id exists in content
    for ex_id in all_exercise_ids(plan):
        assert ex_id in BUNDLE["exercises"], f"unknown exercise id {ex_id}"

    # the anchor slot lands on the long-session day when it survives capping
    anchored = [s for s in sessions if s.get("anchor")]
    for s in anchored:
        assert s["day"] == capacity["longSessionDay"]

    # plan-level bookkeeping
    assert plan["blockType"]
    assert plan["blockPosition"]["sequence"]
    assert len(plan["explanations"]) >= 5
    assert isinstance(plan["planWarnings"], list)


@pytest.mark.parametrize("schedule", ["3day", "5day"])
@pytest.mark.parametrize("recovery", ["green", "yellow"])
@pytest.mark.parametrize("mode", MODES)
def test_invariants_across_grid(mode, recovery, schedule):
    baseline = make_baseline(mode=mode, recovery=recovery, schedule=schedule)
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    check_invariants(plan, baseline)
    if mode == "recovery":
        assert all(s["intensity"] != "hard" for s in workout_sessions(plan))


def test_week_covers_all_seven_days_with_deliberate_rest():
    baseline = make_baseline()
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    dates = sorted(s["date"] for s in plan["sessions"])
    expected = [(WEEK_START + datetime.timedelta(days=i)).isoformat() for i in range(7)]
    assert dates == expected
    rest = [s for s in plan["sessions"] if s["type"] == "rest"]
    assert any(s["day"] == baseline["capacity"]["restDay"] for s in rest)
    for s in rest:
        assert s.get("why")


def test_deload_triggers_at_seven_weeks_with_high_adherence():
    baseline = make_baseline(mode="strength")
    context = make_context(
        weeksSinceDeload=7,
        lastReviewDecision={"adherence": "high"},
        planHistory=["base", "base"],
    )
    plan = planner.generate_plan(baseline, WEEK_START, context, BUNDLE)
    assert plan["blockType"] == "deload"
    # deload variant caps intensity at moderate: no hard sessions
    assert all(s["intensity"] != "hard" for s in workout_sessions(plan))
    assert any("deload" in e.lower() for e in plan["explanations"])


def test_accepted_reduce_hard_adjustment_eases_a_hard_session():
    """Accepting the reduce-hard review adjustment must visibly change the next
    week: fewer hard sessions than the same context without the decision."""
    baseline = make_baseline(mode="hybrid")
    plain = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    context = make_context(
        lastReviewDecision={
            "decision": "accepted",
            "finalAdjustment": {"type": "reduce-hard", "by": 1},
        }
    )
    reduced = planner.generate_plan(baseline, WEEK_START, context, BUNDLE)

    def hard_count(plan):
        return sum(1 for s in workout_sessions(plan) if s["intensity"] == "hard")

    assert hard_count(plain) > 0
    assert hard_count(reduced) == hard_count(plain) - 1
    assert reduced["appliedAdjustment"] == {"type": "reduce-hard", "by": 1}
    assert any("review adjustment" in e.lower() for e in reduced["explanations"])
    check_invariants(reduced, baseline)


def test_no_deload_without_high_adherence():
    baseline = make_baseline(mode="strength")
    context = make_context(weeksSinceDeload=7, lastReviewDecision={"adherence": "low"})
    plan = planner.generate_plan(baseline, WEEK_START, context, BUNDLE)
    assert plan["blockType"] != "deload"


def test_force_block_type_strips_hard_sessions():
    baseline = make_baseline(
        mode="hybrid",
        safetyFlags=["concerning pain reported"],
        forceBlockType="return-to-training",
    )
    baseline["recoveryProfile"]["recoveryStatus"] = "red"
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    assert plan["blockType"] == "return-to-training"
    assert all(s["intensity"] != "hard" for s in workout_sessions(plan))
    check_invariants(plan, baseline)


def test_hybrid_priority_mix_80_tilts_toward_strength():
    baseline = make_baseline(mode="hybrid", priorityMix=80)
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    sessions = workout_sessions(plan)
    strength_count = sum(1 for s in sessions if s["type"] == "strength")
    run_count = sum(1 for s in sessions if s["type"].startswith("run"))
    assert strength_count > run_count


def test_hybrid_priority_mix_20_tilts_toward_running():
    baseline = make_baseline(mode="hybrid", priorityMix=20)
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    sessions = workout_sessions(plan)
    strength_count = sum(1 for s in sessions if s["type"] == "strength")
    run_count = sum(1 for s in sessions if s["type"].startswith("run"))
    assert run_count > strength_count


def test_hard_run_and_hard_strength_are_spaced_when_days_allow():
    # priorityMix 20 converts a hard strength slot into a hard quality run, so the
    # week holds one hard run and one hard strength: they must not sit adjacent.
    baseline = make_baseline(mode="hybrid", priorityMix=20, schedule="5day")
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    sessions = workout_sessions(plan)
    hard_runs = [s for s in sessions if s["intensity"] == "hard" and s["type"].startswith("run")]
    hard_strength = [s for s in sessions if s["intensity"] == "hard" and s["type"] == "strength"]
    assert hard_runs and hard_strength
    for r in hard_runs:
        for st in hard_strength:
            gap = abs(
                (datetime.date.fromisoformat(r["date"]) - datetime.date.fromisoformat(st["date"])).days
            )
            assert gap >= 2
    assert not any("back to back" in w for w in plan["planWarnings"])


def test_wrist_flag_never_yields_wrist_contraindicated_exercise():
    baseline = make_baseline(
        mode="strength",
        skillProfiles=[
            {
                "skillId": "handstand",
                "currentNodeId": HANDSTAND_NODE,
                "priority": "secondary",
                "weeklyFrequency": 2,
                "jointFlags": ["wrist"],
                "bestNotes": "",
                "limiter": None,
            },
        ],
    )
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    for ex_id in all_exercise_ids(plan):
        contraindications = BUNDLE["exercises"][ex_id].get("contraindications") or []
        assert "wrist" not in contraindications, f"{ex_id} loads the wrist"
    check_invariants(plan, baseline)


def test_wrist_substitution_is_flagged_honestly():
    # calisthenics-skill mode with a wrist flag forces real substitutions
    baseline = make_baseline(
        mode="calisthenics-skill",
        skillProfiles=[
            {
                "skillId": "handstand",
                "currentNodeId": HANDSTAND_NODE,
                "priority": "primary",
                "weeklyFrequency": 2,
                "jointFlags": ["wrist"],
                "bestNotes": "",
                "limiter": None,
            },
        ],
    )
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    substituted = [
        item
        for s in workout_sessions(plan)
        for item in s.get("mainWork") or []
        if item.get("substitutedFor")
    ]
    assert substituted, "expected at least one honest substitution note"
    for ex_id in all_exercise_ids(plan):
        assert "wrist" not in (BUNDLE["exercises"][ex_id].get("contraindications") or [])


def test_running_event_sequence_counts_back_from_event():
    event_date = WEEK_START + datetime.timedelta(weeks=8)
    baseline = make_baseline(mode="running-event", event={"dateISO": event_date.isoformat()})
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    seq = plan["blockPosition"]["sequence"]
    assert seq[-3:] == ["taper", "taper", "taper"]  # a real multi-week taper, not a deload
    assert "peak" in seq
    assert plan["blockType"] == seq[0] == "base"


def test_event_sequence_ends_in_a_three_week_taper_when_there_is_room():
    seq = skeletons._event_sequence(12)
    assert seq[-3:] == ["taper", "taper", "taper"]
    assert "peak" in seq and "base" in seq
    assert "deload" not in seq  # the event taper is its own block type now
    # A short runway still tapers, just for fewer weeks.
    assert skeletons._event_sequence(2) == ["taper", "taper"]
    assert skeletons._event_sequence(1) == ["taper"]


def _longest_run_seconds(plan):
    return max(
        (
            item.get("timeSeconds", 0)
            for s in workout_sessions(plan)
            if s["type"].startswith("run")
            for item in s["mainWork"]
        ),
        default=0,
    )


def test_event_taper_holds_intensity_but_cuts_volume():
    # Event 3 weeks out: the upcoming week is the first taper week.
    taper_baseline = make_baseline(
        mode="running-event",
        event={"dateISO": (WEEK_START + datetime.timedelta(weeks=3)).isoformat()},
    )
    taper = planner.generate_plan(taper_baseline, WEEK_START, make_context(), BUNDLE)
    assert taper["blockType"] == "taper"
    # Intensity held (unlike a deload): the quality sessions stay hard.
    assert any(s["intensity"] == "hard" for s in workout_sessions(taper))

    # Volume cut: the taper long run is shorter than the same run in a base week.
    base_baseline = make_baseline(
        mode="running-event",
        event={"dateISO": (WEEK_START + datetime.timedelta(weeks=12)).isoformat()},
    )
    base = planner.generate_plan(base_baseline, WEEK_START, make_context(), BUNDLE)
    assert base["blockType"] == "base"
    assert _longest_run_seconds(taper) < _longest_run_seconds(base)
    assert any("taper" in e.lower() for e in taper["explanations"])


def test_taper_deepens_as_the_event_approaches():
    def taper_run(weeks_out):
        baseline = make_baseline(
            mode="running-event",
            event={"dateISO": (WEEK_START + datetime.timedelta(weeks=weeks_out)).isoformat()},
        )
        plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
        assert plan["blockType"] == "taper"
        return _longest_run_seconds(plan)

    # 3 weeks out (cut ~20%) > 2 weeks out (~40%) > race week (~60% cut).
    assert taper_run(3) > taper_run(2) > taper_run(1)


def test_taper_is_distinct_from_deload():
    taper_baseline = make_baseline(
        mode="running-event",
        event={"dateISO": (WEEK_START + datetime.timedelta(weeks=3)).isoformat()},
    )
    taper = planner.generate_plan(taper_baseline, WEEK_START, make_context(), BUNDLE)
    assert taper["blockType"] == "taper"
    assert any(s["intensity"] == "hard" for s in workout_sessions(taper))

    deload_ctx = make_context(
        weeksSinceDeload=7,
        lastReviewDecision={"adherence": "high"},
        planHistory=["base", "base"],
    )
    deload = planner.generate_plan(make_baseline(mode="strength"), WEEK_START, deload_ctx, BUNDLE)
    assert deload["blockType"] == "deload"
    assert all(s["intensity"] != "hard" for s in workout_sessions(deload))


def _hard_run_count(plan):
    return sum(
        1
        for s in workout_sessions(plan)
        if s["type"].startswith("run") and s["intensity"] == "hard"
    )


def test_polarized_running_week_keeps_quality_to_two_and_keeps_easy():
    # StogglSperlich2015: ~80/20 polarized, roughly two hard quality sessions/week.
    for mode in ("running-event", "running-base"):
        plan = planner.generate_plan(make_baseline(mode=mode), WEEK_START, make_context(), BUNDLE)
        assert plan["blockType"] in ("base", "build")
        assert _hard_run_count(plan) <= 2
        assert any(s["type"] == "run-easy" for s in workout_sessions(plan))
        assert any("80/20" in e for e in plan["explanations"])


def test_polarized_cap_leaves_strength_mode_alone():
    plan = planner.generate_plan(make_baseline(mode="strength"), WEEK_START, make_context(), BUNDLE)
    assert not any("80/20" in e for e in plan["explanations"])


def test_marathon_mode_counts_back_through_the_mesocycles():
    event_date = WEEK_START + datetime.timedelta(weeks=18)
    baseline = make_baseline(mode="marathon", event={"dateISO": event_date.isoformat()})
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    seq = plan["blockPosition"]["sequence"]
    assert seq[-3:] == ["taper", "taper", "taper"]  # a 3-week taper
    assert set(seq) == {"base", "build", "peak", "taper"}
    assert seq[0] == "base" and plan["blockType"] == "base"
    assert seq.count("base") >= seq.count("peak")  # endurance base is the longest block
    assert any("marathon" in e.lower() for e in plan["explanations"])


def test_marathon_week_includes_a_marathon_pace_run_at_m_zone():
    # 6 weeks out lands in the race-prep peak, where all quality survives.
    event_date = WEEK_START + datetime.timedelta(weeks=6)
    baseline = make_baseline(mode="marathon", event={"dateISO": event_date.isoformat()})
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    assert plan["blockType"] == "peak"
    mp_sessions = [s for s in workout_sessions(plan) if s["type"] == "run-mp"]
    assert mp_sessions
    zones = [item.get("paceZone") for s in mp_sessions for item in s["mainWork"]]
    assert "M" in zones


def test_marathon_long_run_ramps_through_the_build_and_is_capped():
    def long_run(weeks_out):
        baseline = make_baseline(
            mode="marathon",
            event={"dateISO": (WEEK_START + datetime.timedelta(weeks=weeks_out)).isoformat()},
        )
        plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
        longest = max(
            item.get("timeSeconds", 0)
            for s in workout_sessions(plan)
            if s["type"] == "run-long"
            for item in s["mainWork"]
        )
        return longest, plan["blockType"]

    base_secs, base_bt = long_run(18)
    peak_secs, peak_bt = long_run(6)
    assert base_bt == "base" and peak_bt == "peak"
    assert peak_secs > base_secs  # the long run lengthens toward race prep
    assert peak_secs <= 3.5 * 3600  # never beyond ~24 mi / 3.5 h


def test_skill_block_carries_stop_conditions():
    baseline = make_baseline(mode="strength")
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    blocks = [s["skillBlock"] for s in workout_sessions(plan) if s.get("skillBlock")]
    assert blocks, "secondary skill profile should add skill blocks"
    for block in blocks:
        assert block["skillId"] == "pull-up-line"
        assert block["stopConditions"]
        assert block["drill"]["exerciseId"] in BUNDLE["exercises"]


def test_run_sessions_carry_pace_and_hr_zone():
    baseline = make_baseline(mode="running-base")
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    run_items = [
        item
        for s in workout_sessions(plan)
        if s["type"].startswith("run")
        for item in s["mainWork"]
        if item.get("paceZone")
    ]
    assert run_items
    for item in run_items:
        assert item["paceSecondsPerKm"] == baseline["paceZones"][item["paceZone"]]
        assert item["hrZone"]["zone"] in (1, 2, 3, 4, 5)


def _move_fixture():
    baseline = make_baseline(
        mode="maintenance",
        capacity={
            "maxHardSessionsPerWeek": 2,
            "trainingDays": ["mon", "tue", "thu", "sat"],
            "longSessionDay": "sat",
            "restDay": "sun",
        },
    )
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    return baseline, plan


def test_move_session_to_rest_day_raises():
    baseline, plan = _move_fixture()
    session = workout_sessions(plan)[0]
    with pytest.raises(ValueError):
        planner.move_session(plan, session["id"], date_for("sun"), baseline)


def test_move_session_to_non_training_day_raises():
    baseline, plan = _move_fixture()
    session = workout_sessions(plan)[0]
    with pytest.raises(ValueError):
        planner.move_session(plan, session["id"], date_for("wed"), baseline)


def test_move_session_to_free_training_day_succeeds_ids_stable():
    baseline, plan = _move_fixture()
    # maintenance has 3 slots on 4 training days: thu holds a rest placeholder
    free_day = "thu"
    assert any(s["day"] == free_day and s["type"] == "rest" for s in plan["sessions"])
    session = next(s for s in workout_sessions(plan) if s["day"] == "mon")
    ids_before = sorted(s["id"] for s in plan["sessions"])

    moved = planner.move_session(plan, session["id"], date_for(free_day), baseline)

    ids_after = sorted(s["id"] for s in moved["sessions"])
    assert ids_after == ids_before
    moved_session = next(s for s in moved["sessions"] if s["id"] == session["id"])
    assert moved_session["day"] == free_day
    assert moved_session["date"] == date_for(free_day)
    # the vacated day now holds the rest placeholder
    assert any(s["day"] == "mon" and s["type"] == "rest" for s in moved["sessions"])
    check_invariants(moved, baseline)


def test_move_session_to_occupied_day_raises():
    baseline, plan = _move_fixture()
    session = next(s for s in workout_sessions(plan) if s["day"] == "mon")
    occupied = next(s for s in workout_sessions(plan) if s["day"] != "mon")
    with pytest.raises(ValueError):
        planner.move_session(plan, session["id"], occupied["date"], baseline)


def test_explanations_read_as_rule_trace():
    baseline = make_baseline(mode="hybrid", recovery="yellow")
    plan = planner.generate_plan(baseline, WEEK_START, make_context(), BUNDLE)
    trace = " ".join(plan["explanations"]).lower()
    assert "week type" in trace or "block" in trace
    assert "hard" in trace
    for line in plan["explanations"]:
        assert "—" not in line  # no em-dashes, house style
