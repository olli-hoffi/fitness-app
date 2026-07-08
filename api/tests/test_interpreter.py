from api import interpreter

# Minimal fake skills_content: two-node tree simulating the pull-up line for skill
# node resolution tests. Deliberately not the real content.
FAKE_SKILLS = {
    "pull-up-line": {
        "skillId": "pull-up-line",
        "nodes": [
            {"id": "pul-1-hang-and-scap", "name": "Hang and Scapular Control", "prerequisites": []},
            {"id": "pul-2-rows-and-negatives", "name": "Rows and Negatives", "prerequisites": ["pul-1-hang-and-scap"]},
            {"id": "pul-3-first-pull-up", "name": "First Pull-up", "prerequisites": ["pul-2-rows-and-negatives"]},
        ],
    },
}

GREEN_ANSWERS = {
    # safety
    "painNow": "none",
    "medicalRestrictions": "",
    "avoidMovements": [],
    "illness": False,
    # mode
    "primaryMode": "hybrid",
    # goal
    "mainGoal": "Run a faster 10k and keep some strength",
    "event": None,
    "bodyCompositionGoal": "maintain",
    "skillTargets": ["pull-up-line"],
    "priorityMix": 50,
    "successDefinition": "Sub-45 10k",
    # baseline
    "weeklyCardioHours": 3.0,
    "weeklyStrengthHours": 2.0,
    "sessionsPerWeekRecent": 4,
    "consistency": "steady",
    # benchmarks
    "runBenchmark": {"distanceKm": 10, "seconds": 3600},
    "strengthLevel": "intermediate",
    "perDomainLevels": {"strength": 3, "runningEndurance": 3},
    # skill branch
    "skillProfilesInput": [
        {
            "skillId": "pull-up-line",
            "prerequisitesOwned": ["pul-1-hang-and-scap", "pul-2-rows-and-negatives"],
            "bestNotes": "Can do 5 negatives cleanly",
            "limiter": None,
            "jointFlags": [],
            "weeklyFrequency": 2,
            "priority": "secondary",
        },
    ],
    # recovery
    "sleepDuration": 7.5,
    "sleepQuality": "good",
    "stressLevel": "low",
    "sorenessPattern": "low",
    "painStatus": "none",
    "hrvAvailable": False,
    "restingPulseAvailable": False,
    "lastDeloadISO": None,
    "planBreakers": "",
    "recoveryPractices": ["stretching"],
    # schedule
    "trainingDays": ["mon", "tue", "wed", "thu", "fri"],
    "longSessionDay": "sat",
    "restDay": "sun",
    "maxSessionMinutes": 60,
    "startDateISO": "2026-07-06",
    # environment
    "gymType": "commercial",
    "equipment": ["barbell", "pull-up-bar"],
    "runningAccess": True,
    # nutrition
    "heightCm": 178,
    "weightKg": 75,
    "age": 30,
    "sex": "male",
    "proteinConsistency": "most-days",
    "restrictions": [],
    "trackingFriction": "low",
    # preferences
    "enjoys": ["running"],
    "avoids": ["burpees"],
    "coachingStyle": "explaining",
    "metricsSensitivity": "loves-data",
}

EXPECTED_TOP_LEVEL_KEYS = {
    "primaryMode", "domains", "capacity", "recoveryProfile", "skillProfiles",
    "safetyFlags", "nutritionTargets", "nutritionProfile", "paceZones", "vdot", "hrZones",
    "priorityMix", "planningConfidence", "preferences",
}


def test_green_happy_path_has_all_top_level_keys():
    baseline = interpreter.interpret(GREEN_ANSWERS, FAKE_SKILLS)
    assert EXPECTED_TOP_LEVEL_KEYS.issubset(baseline.keys())
    assert "createdAt" not in baseline
    assert "forceBlockType" not in baseline


def test_green_happy_path_capacity_and_confidence():
    baseline = interpreter.interpret(GREEN_ANSWERS, FAKE_SKILLS)
    # min(len(trainingDays)=5, sessionsPerWeekRecent+1=5) = 5, capped at 4 -> 4; no subtractions -> 4
    assert baseline["capacity"]["maxHardSessionsPerWeek"] == 4
    assert baseline["capacity"]["trainingDays"] == GREEN_ANSWERS["trainingDays"]
    assert baseline["capacity"]["longSessionDay"] == "sat"
    assert baseline["capacity"]["restDay"] == "sun"
    assert baseline["recoveryProfile"]["recoveryStatus"] == "green"
    assert baseline["planningConfidence"] == "high"  # benchmarks given + consistency steady


def test_hard_session_subtraction_poor_sleep_and_high_stress():
    answers = {**GREEN_ANSWERS, "sleepQuality": "poor", "stressLevel": "high"}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    # base min(5,5)=5 capped at 4 -> 4; minus 1 for poor sleep, minus 1 for high stress -> 2
    assert baseline["capacity"]["maxHardSessionsPerWeek"] == 2


def test_hard_session_floor_is_zero():
    answers = {
        **GREEN_ANSWERS,
        "sleepDuration": 5.0,
        "sleepQuality": "poor",
        "stressLevel": "high",
        "sorenessPattern": "high",
        "trainingDays": ["mon", "tue"],
        "sessionsPerWeekRecent": 1,
    }
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    # base min(2, 2)=2; minus 3 (sleep, stress, soreness) -> floored at 0
    assert baseline["capacity"]["maxHardSessionsPerWeek"] == 0


def test_concerning_pain_forces_red_and_return_to_training():
    answers = {**GREEN_ANSWERS, "painNow": "concerning", "painStatus": "concerning"}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["recoveryProfile"]["recoveryStatus"] == "red"
    assert len(baseline["safetyFlags"]) > 0
    assert baseline["forceBlockType"] == "return-to-training"


def test_illness_forces_red_and_return_to_training():
    answers = {**GREEN_ANSWERS, "illness": True}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["recoveryProfile"]["recoveryStatus"] == "red"
    assert baseline["forceBlockType"] == "return-to-training"


def test_medical_restrictions_and_avoid_list_flagged_as_safety():
    answers = {**GREEN_ANSWERS, "medicalRestrictions": "Recovering from ACL surgery", "avoidMovements": ["jumping"]}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["forceBlockType"] == "return-to-training"
    assert len(baseline["safetyFlags"]) >= 2


def test_yellow_recovery_status_two_of_four():
    answers = {**GREEN_ANSWERS, "stressLevel": "high", "sorenessPattern": "high"}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["recoveryProfile"]["recoveryStatus"] == "yellow"


def test_planning_confidence_low_when_no_benchmarks():
    answers = {**GREEN_ANSWERS, "runBenchmark": None, "strengthLevel": None}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["planningConfidence"] == "low"


def test_planning_confidence_low_when_restarting():
    answers = {**GREEN_ANSWERS, "consistency": "restarting"}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["planningConfidence"] == "low"


def test_planning_confidence_medium_otherwise():
    answers = {**GREEN_ANSWERS, "consistency": "patchy"}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["planningConfidence"] == "medium"


def test_domains_cover_nine_spec_domains_with_defaults():
    baseline = interpreter.interpret(GREEN_ANSWERS, FAKE_SKILLS)
    domains = baseline["domains"]
    expected = {
        "strength", "hypertrophyOrPhysique", "runningEndurance", "speedOrPower",
        "mobility", "calisthenicsSkill", "recovery", "nutritionConsistency", "bodyMaintenance",
    }
    assert set(domains.keys()) == expected
    assert domains["strength"]["level"] == 3  # provided in perDomainLevels
    assert domains["mobility"]["level"] == 2  # default
    assert domains["mobility"]["evidence"] == "self-estimate at onboarding"
    assert domains["mobility"]["limiter"] is None


def test_nutrition_targets_use_combined_hours_and_goal_fallback():
    answers = {**GREEN_ANSWERS, "bodyCompositionGoal": None}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["nutritionTargets"]["kcal"] > 0
    assert baseline["nutritionProfile"]["heightCm"] == 178


def test_pace_zones_are_daniels_emtir_from_vdot():
    # A 60:00 10K maps to VDOT ~32 (Daniels Table 5.1).
    zones = interpreter.pace_zones(3600, 10)
    assert set(zones) >= {"E", "M", "T", "I", "R"}
    # ordered fastest (fewest s/km) to slowest: R < I < T < M < E
    assert zones["R"] < zones["I"] < zones["T"] < zones["M"] < zones["E"]
    assert 30 <= interpreter.race_vdot(3600, 10) <= 34


def test_pace_zones_none_without_running_data():
    answers = {**GREEN_ANSWERS, "runBenchmark": None, "event": None}
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["paceZones"] is None
    assert baseline["vdot"] is None


def test_pace_zones_fall_back_to_event_target_when_no_benchmark():
    answers = {
        **GREEN_ANSWERS,
        "runBenchmark": None,
        "event": {"dateISO": "2026-09-01", "distanceKm": 21.1, "targetSeconds": 6000},
    }
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    assert baseline["paceZones"] is not None
    assert baseline["paceZones"] == interpreter.pace_zones(6000, 21.1)
    assert baseline["vdot"] == interpreter.race_vdot(6000, 21.1)


def test_karvonen_hr_zones_age_30_resting_50():
    zones = interpreter.hr_zones(30, 50)
    zone1 = next(z for z in zones if z["zone"] == 1)
    # maxHR = 190, hrr = 140; lo = 50 + 0.5*140 = 120
    assert zone1["lo"] == 120
    assert len(zones) == 5


def test_hr_zones_percent_of_max_without_resting():
    zones = interpreter.hr_zones(30, None)
    zone1 = next(z for z in zones if z["zone"] == 1)
    # maxHR = 190; lo = 0.5*190 = 95
    assert zone1["lo"] == 95


def test_skill_node_resolution_owns_first_two_prerequisites():
    # prerequisitesOwned = [node-1, node-2]. Node 2's prerequisites ([node-1]) are
    # fully owned and it is first in tree order, so it is the current node: the
    # athlete has cleared node 1 and is working through node 2's exit criterion.
    baseline = interpreter.interpret(GREEN_ANSWERS, FAKE_SKILLS)
    profile = next(p for p in baseline["skillProfiles"] if p["skillId"] == "pull-up-line")
    assert profile["currentNodeId"] == "pul-2-rows-and-negatives"


def test_skill_node_resolution_defaults_to_first_node_when_no_prereqs_owned():
    answers = {
        **GREEN_ANSWERS,
        "skillProfilesInput": [
            {
                "skillId": "pull-up-line",
                "prerequisitesOwned": [],
                "bestNotes": "",
                "limiter": None,
                "jointFlags": [],
                "weeklyFrequency": 1,
                "priority": "block",
            },
        ],
    }
    baseline = interpreter.interpret(answers, FAKE_SKILLS)
    profile = next(p for p in baseline["skillProfiles"] if p["skillId"] == "pull-up-line")
    assert profile["currentNodeId"] == "pul-1-hang-and-scap"


def test_preferences_pass_through():
    baseline = interpreter.interpret(GREEN_ANSWERS, FAKE_SKILLS)
    assert baseline["preferences"]["coachingStyle"] == "explaining"
    assert baseline["preferences"]["metricsSensitivity"] == "loves-data"
    assert baseline["priorityMix"] == 50
    assert baseline["primaryMode"] == "hybrid"
