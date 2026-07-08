"""Review engine tests: planned-vs-actual WeeklyReview and the one suggested
adjustment, proving first-match-wins across the five rules, plus paceNotes.

Fixtures are built by hand; no file IO. skills_content is a minimal fake tree.
"""
from api import review

WEEK_ID = "2026-W28"


def make_session(index, day, sess_type="strength", intensity="moderate", pace_zone=None,
                 pace_seconds=None, skill_block=None):
    session = {
        "id": f"{WEEK_ID}-{index}",
        "date": f"2026-07-{6 + index:02d}",
        "day": day,
        "type": sess_type,
        "title": f"{sess_type} session {index}",
        "intensity": intensity,
        "mainWork": [],
        "skillBlock": skill_block,
        "status": "planned",
    }
    if sess_type.startswith("run") and pace_zone:
        session["mainWork"] = [{"exerciseId": "run", "paceZone": pace_zone, "paceSecondsPerKm": pace_seconds}]
    return session


def make_plan(sessions):
    return {"weekId": WEEK_ID, "sessions": sessions}


def make_log(session_id, sess_type="strength", completion="full", rpe=5, minutes=45,
            strength_sets=None, run_summary=None, skill_work=None):
    return {
        "weekId": WEEK_ID,
        "sessionId": session_id,
        "sessionType": sess_type,
        "completion": completion,
        "rpe": rpe,
        "minutes": minutes,
        "strengthSets": strength_sets or [],
        "runSummary": run_summary,
        "skillWork": skill_work or [],
    }


def make_readiness(status, date):
    return {"date": date, "status": status, "score": 3, "factors": []}


FAKE_SKILLS = {
    "front-lever": {
        "skillId": "front-lever",
        "name": "Front Lever",
        "nodes": [
            {
                "id": "fl-1",
                "name": "Node 1",
                "exitCriterion": {"metric": "holdSeconds", "value": 15, "exerciseId": "tuck-front-lever"},
            },
            {
                "id": "fl-2",
                "name": "Node 2",
                "exitCriterion": {"metric": "holdSeconds", "value": 20, "exerciseId": "advanced-tuck-front-lever"},
            },
        ],
    }
}

BASELINE = {
    "paceZones": {"E": 450, "M": 396, "T": 342, "I": 320, "R": 300},
    "skillProfiles": [
        {"skillId": "front-lever", "currentNodeId": "fl-1", "priority": "secondary"},
    ],
}

TARGETS = {"kcal": 2400, "proteinG": 160, "carbsG": 250, "fatG": 70}


def on_target_day(date):
    return {
        "date": date,
        "weightKg": 80.0,
        "totals": {"kcal": 2400, "proteinG": 160, "carbsG": 250, "fatG": 70},
    }


def off_target_day(date):
    return {
        "date": date,
        "weightKg": 80.5,
        "totals": {"kcal": 3200, "proteinG": 90, "carbsG": 400, "fatG": 120},
    }


# ---------------------------------------------------------------------------
# Rule 1: >=2 red readiness days OR >=2 planned hard sessions with no full log
# ---------------------------------------------------------------------------

def test_rule1_wins_via_red_readiness_even_when_rule3_also_matches():
    """Two red readiness days AND a met skill exit criterion both apply;
    first-match-wins must return rule 1's reduce-hard."""
    s1 = make_session(1, "mon", "skill", "moderate",
                      skill_block={"skillId": "front-lever", "nodeId": "fl-1"})
    s2 = make_session(2, "wed", "strength", "moderate")
    plan = make_plan([s1, s2])

    # skill exit criterion met (rule 3 would fire on its own)
    logs = [
        make_log(s1["id"], "skill", completion="full", rpe=5,
                 skill_work=[{"exerciseId": "tuck-front-lever", "holdSeconds": 16, "reps": None}]),
        make_log(s2["id"], "strength", completion="full", rpe=5),
    ]
    readiness = [
        make_readiness("red", "2026-07-06"),
        make_readiness("red", "2026-07-07"),
        make_readiness("green", "2026-07-08"),
    ]
    nutrition_days = [on_target_day("2026-07-06"), on_target_day("2026-07-07")]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"]["type"] == "reduce-hard"
    assert result["effect"]["by"] == 1


def test_rule1_fires_on_two_hard_sessions_without_full_log():
    s1 = make_session(1, "mon", "strength", "hard")
    s2 = make_session(2, "wed", "run-intervals", "hard")
    s3 = make_session(3, "fri", "strength", "moderate")
    plan = make_plan([s1, s2, s3])

    logs = [
        make_log(s1["id"], "strength", completion="partial", rpe=6),
        # s2 has no matching log at all
        make_log(s3["id"], "strength", completion="full", rpe=5),
    ]
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"] == {"type": "reduce-hard", "by": 1}


# ---------------------------------------------------------------------------
# Rule 2: all sessions logged full, mean RPE <= 6, >=4 green days
# ---------------------------------------------------------------------------

def test_rule2_progress_when_full_adherence_low_rpe_and_green_days():
    s1 = make_session(1, "mon", "strength", "moderate")
    s2 = make_session(2, "wed", "strength", "moderate")
    plan = make_plan([s1, s2])

    logs = [
        make_log(s1["id"], "strength", completion="full", rpe=6),
        make_log(s2["id"], "strength", completion="full", rpe=5),
    ]
    readiness = [
        make_readiness("green", "2026-07-06"),
        make_readiness("green", "2026-07-07"),
        make_readiness("green", "2026-07-08"),
        make_readiness("green", "2026-07-09"),
    ]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"]["type"] == "progress"


def test_rule2_does_not_win_over_rule1_when_hard_sessions_incomplete():
    """Full adherence overall condition fails because a hard session lacks a
    full log, so rule 1 must fire first even though green days are plentiful."""
    s1 = make_session(1, "mon", "strength", "hard")
    s2 = make_session(2, "wed", "strength", "hard")
    plan = make_plan([s1, s2])

    logs = []  # neither hard session logged at all
    readiness = [
        make_readiness("green", "2026-07-06"),
        make_readiness("green", "2026-07-07"),
        make_readiness("green", "2026-07-08"),
        make_readiness("green", "2026-07-09"),
    ]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"]["type"] == "reduce-hard"


# ---------------------------------------------------------------------------
# Rule 3: any skill node exit criterion met
# ---------------------------------------------------------------------------

def test_rule3_advance_skill_when_exit_criterion_met_and_rules_1_2_dont_fire():
    s1 = make_session(1, "mon", "skill", "moderate",
                      skill_block={"skillId": "front-lever", "nodeId": "fl-1"})
    plan = make_plan([s1])

    logs = [
        make_log(s1["id"], "skill", completion="partial", rpe=7,
                 skill_work=[{"exerciseId": "tuck-front-lever", "holdSeconds": 15, "reps": None}]),
    ]
    # only one green day (rule 2 needs >=4), no red days, no hard sessions missing
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"]["type"] == "advance-skill"
    assert result["effect"]["skillId"] == "front-lever"
    assert result["effect"]["toNodeId"] == "fl-2"


# ---------------------------------------------------------------------------
# Rule 4: nutrition adherence < 0.5 of logged days
# ---------------------------------------------------------------------------

def test_rule4_nutrition_focus_when_adherence_below_half():
    s1 = make_session(1, "mon", "strength", "moderate")
    plan = make_plan([s1])

    logs = [make_log(s1["id"], "strength", completion="partial", rpe=7)]
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [
        off_target_day("2026-07-06"),
        off_target_day("2026-07-07"),
        on_target_day("2026-07-08"),
    ]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"]["type"] == "nutrition-focus"


# ---------------------------------------------------------------------------
# Rule 5: otherwise -> repeat
# ---------------------------------------------------------------------------

def test_rule5_repeat_when_no_other_rule_matches():
    s1 = make_session(1, "mon", "strength", "moderate")
    plan = make_plan([s1])

    logs = [make_log(s1["id"], "strength", completion="partial", rpe=7)]
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06"), off_target_day("2026-07-07")]

    result = review.suggest(plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert result["effect"]["type"] == "repeat"
    assert isinstance(result["text"], str) and result["text"]


# ---------------------------------------------------------------------------
# paceNotes
# ---------------------------------------------------------------------------

def test_pace_notes_on_target_within_five_percent():
    s1 = make_session(1, "mon", "run-easy", "easy", pace_zone="E", pace_seconds=450)
    plan = make_plan([s1])

    logs = [
        make_log(s1["id"], "run-easy", completion="full", rpe=4,
                 run_summary={"distanceKm": 8.0, "avgPaceSecPerKm": 460}),
    ]
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.build(WEEK_ID, plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    assert len(result["paceNotes"]) == 1
    note = result["paceNotes"][0]
    assert note["sessionId"] == s1["id"]
    assert note["status"] == "on target"


def test_pace_notes_flags_slower_than_zone_outside_tolerance():
    s1 = make_session(1, "mon", "run-easy", "easy", pace_zone="E", pace_seconds=450)
    plan = make_plan([s1])

    logs = [
        make_log(s1["id"], "run-easy", completion="full", rpe=4,
                 run_summary={"distanceKm": 8.0, "avgPaceSecPerKm": 500}),
    ]
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.build(WEEK_ID, plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    note = result["paceNotes"][0]
    assert note["status"] == "slower than planned"


# ---------------------------------------------------------------------------
# review.build: overall shape
# ---------------------------------------------------------------------------

def test_build_returns_weekly_review_shape():
    s1 = make_session(1, "mon", "strength", "moderate")
    s2 = make_session(2, "wed", "rest", "rest")
    plan = make_plan([s1, s2])

    logs = [make_log(s1["id"], "strength", completion="full", rpe=5,
                     strength_sets=[{"exerciseId": "back-squat", "weight": 100, "reps": 5}])]
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06"), on_target_day("2026-07-07")]

    result = review.build(WEEK_ID, plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)

    assert result["weekId"] == WEEK_ID
    assert "plannedVsActual" in result
    assert "bodyweightTrend" in result
    assert "paceNotes" in result
    assert "suggestedAdjustment" in result
    assert "text" in result["suggestedAdjustment"]
    assert "effect" in result["suggestedAdjustment"]
    assert "type" in result["suggestedAdjustment"]["effect"]

    pva = result["plannedVsActual"]
    assert pva["plannedSessions"] == 1  # rest days are excluded from the training count
    assert pva["loggedSessions"] == 1
    assert pva["fullCompletions"] == 1

    assert result["bodyweightTrend"] == round((80.0 + 80.0) / 2, 1)


def test_build_no_shame_language_in_text_fields():
    """Neutral wording only: no shame-adjacent words anywhere in generated text."""
    s1 = make_session(1, "mon", "strength", "hard")
    s2 = make_session(2, "wed", "strength", "hard")
    plan = make_plan([s1, s2])
    logs = []
    readiness = [make_readiness("green", "2026-07-06")]
    nutrition_days = [on_target_day("2026-07-06")]

    result = review.build(WEEK_ID, plan, logs, readiness, nutrition_days, TARGETS, FAKE_SKILLS, BASELINE)
    blob = result["suggestedAdjustment"]["text"].lower()
    for banned in ("fail", "lazy", "bad", "should have", "missed out", "—"):
        assert banned not in blob


# ---------------------------------------------------------------------------
# strengthVolumeNote (SchoenfeldEtAl2017)
# ---------------------------------------------------------------------------

def test_strength_volume_note_flags_under_dosed_muscle():
    s = make_session(1, "mon", "strength")
    s["mainWork"] = [{"exerciseId": "back-squat", "sets": 3}]
    plan = make_plan([s])
    exercises = {"back-squat": {"targetMuscles": ["quads", "glutes"]}}
    result = review.build(WEEK_ID, plan, [], [], [], TARGETS, FAKE_SKILLS, BASELINE, exercises)
    note = result["strengthVolumeNote"]
    assert note is not None
    assert note["setsPerMuscle"]["quads"] == 3
    assert "quads" in note["underDosedMuscles"]


def test_strength_volume_note_absent_without_exercise_library():
    s = make_session(1, "mon", "strength")
    s["mainWork"] = [{"exerciseId": "back-squat", "sets": 3}]
    plan = make_plan([s])
    result = review.build(WEEK_ID, plan, [], [], [], TARGETS, FAKE_SKILLS, BASELINE)
    assert result["strengthVolumeNote"] is None


def test_strength_volume_note_satisfied_when_target_met():
    s1 = make_session(1, "mon", "strength")
    s1["mainWork"] = [{"exerciseId": "back-squat", "sets": 6}]
    s2 = make_session(2, "thu", "strength")
    s2["mainWork"] = [{"exerciseId": "back-squat", "sets": 6}]
    plan = make_plan([s1, s2])
    exercises = {"back-squat": {"targetMuscles": ["quads", "glutes"]}}
    result = review.build(WEEK_ID, plan, [], [], [], TARGETS, FAKE_SKILLS, BASELINE, exercises)
    note = result["strengthVolumeNote"]
    assert note["setsPerMuscle"]["quads"] == 12
    assert note["underDosedMuscles"] == []
