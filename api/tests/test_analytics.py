from api import analytics


# ---------------------------------------------------------------------------
# epley_1rm
# ---------------------------------------------------------------------------

def test_epley_1rm_100kg_x5_is_116_7():
    assert round(analytics.epley_1rm(100, 5), 1) == 116.7


def test_epley_1rm_zero_reps_is_just_weight():
    assert round(analytics.epley_1rm(80, 0), 1) == 80.0


# ---------------------------------------------------------------------------
# detect_prs: lift PRs
# ---------------------------------------------------------------------------

def _strength_log(date, exercise_id, sets):
    return {
        "date": date,
        "sessionType": "strength",
        "minutes": 45,
        "strengthSets": [
            {"exerciseId": exercise_id, "weight": w, "reps": r} for (w, r) in sets
        ],
        "runSummary": None,
        "skillWork": [],
    }


def test_lift_pr_fires_when_epley_beats_history():
    history = [_strength_log("2026-06-01", "back-squat", [(100, 5)])]  # epley 116.7
    new_log = _strength_log("2026-06-08", "back-squat", [(105, 5)])  # epley 122.5
    prs = analytics.detect_prs(new_log, history)
    lift_prs = [p for p in prs if p["kind"] == "lift"]
    assert len(lift_prs) == 1
    pr = lift_prs[0]
    assert pr["label"] == "back-squat"
    assert round(pr["value"], 1) == 122.5
    assert round(pr["previous"], 1) == 116.7


def test_lift_pr_does_not_fire_when_epley_does_not_beat_history():
    history = [_strength_log("2026-06-01", "back-squat", [(110, 5)])]  # epley 128.3
    new_log = _strength_log("2026-06-08", "back-squat", [(100, 5)])  # epley 116.7
    prs = analytics.detect_prs(new_log, history)
    assert [p for p in prs if p["kind"] == "lift"] == []


def test_lift_pr_uses_best_set_in_the_log_not_first_set():
    history = [_strength_log("2026-06-01", "back-squat", [(100, 5)])]  # epley 116.7
    new_log = _strength_log("2026-06-08", "back-squat", [(90, 8), (105, 5)])  # best 122.5
    prs = analytics.detect_prs(new_log, history)
    lift_prs = [p for p in prs if p["kind"] == "lift"]
    assert len(lift_prs) == 1
    assert round(lift_prs[0]["value"], 1) == 122.5


def test_lift_pr_with_no_history_for_exercise_fires():
    new_log = _strength_log("2026-06-08", "deadlift", [(120, 5)])
    prs = analytics.detect_prs(new_log, [])
    lift_prs = [p for p in prs if p["kind"] == "lift"]
    assert len(lift_prs) == 1
    assert lift_prs[0]["previous"] is None


# ---------------------------------------------------------------------------
# detect_prs: pace PRs
# ---------------------------------------------------------------------------

def _run_log(date, distance_km, avg_pace):
    return {
        "date": date,
        "sessionType": "run-easy",
        "minutes": 30,
        "strengthSets": [],
        "runSummary": {"distanceKm": distance_km, "avgPaceSecPerKm": avg_pace},
        "skillWork": [],
    }


def test_pace_pr_fires_in_5k_bucket_when_faster():
    history = [_run_log("2026-05-01", 5.0, 330)]  # 5:30/km
    new_log = _run_log("2026-06-01", 5.2, 300)  # 5:00/km, faster
    prs = analytics.detect_prs(new_log, history)
    pace_prs = [p for p in prs if p["kind"] == "pace"]
    assert len(pace_prs) == 1
    pr = pace_prs[0]
    assert pr["label"] == "5k"
    assert pr["value"] == 300
    assert pr["previous"] == 330


def test_malformed_logs_are_skipped_not_raised():
    """One odd log (missing pace fields, bodyweight sets without weight) must
    never break PR detection for everything else."""
    bad_run = _run_log("2026-05-01", 5.0, 300)
    bad_run["runSummary"] = {"distanceKm": 5.0}  # no avgPaceSecPerKm
    bad_lift = _strength_log("2026-05-02", "push-up", [(100, 5)])
    bad_lift["strengthSets"] = [{"exerciseId": "push-up", "weight": None, "reps": 12}]
    good = _run_log("2026-06-01", 5.0, 290)
    prs = analytics.detect_prs(good, [bad_run, bad_lift])
    assert [p["kind"] for p in prs] == ["pace"]
    assert analytics.detect_prs(bad_run, []) == []
    assert analytics.detect_prs(bad_lift, []) == []


def test_pace_pr_does_not_fire_when_slower():
    history = [_run_log("2026-05-01", 5.0, 300)]
    new_log = _run_log("2026-06-01", 5.1, 320)
    prs = analytics.detect_prs(new_log, history)
    assert [p for p in prs if p["kind"] == "pace"] == []


def test_pace_pr_buckets_are_independent():
    # a fast 1k should not be compared against 10k history
    history = [_run_log("2026-05-01", 10.0, 360)]
    new_log = _run_log("2026-06-01", 1.0, 400)
    prs = analytics.detect_prs(new_log, history)
    pace_prs = [p for p in prs if p["kind"] == "pace"]
    assert len(pace_prs) == 1
    assert pace_prs[0]["label"] == "1k"


# ---------------------------------------------------------------------------
# detect_prs: skill PRs
# ---------------------------------------------------------------------------

def _skill_log(date, drills):
    return {
        "date": date,
        "sessionType": "skill",
        "minutes": 20,
        "strengthSets": [],
        "runSummary": None,
        "skillWork": drills,
    }


def test_skill_pr_fires_on_better_hold_seconds():
    history = [_skill_log("2026-05-01", [{"exerciseId": "front-lever-hold", "holdSeconds": 8, "reps": None}])]
    new_log = _skill_log("2026-06-01", [{"exerciseId": "front-lever-hold", "holdSeconds": 11, "reps": None}])
    prs = analytics.detect_prs(new_log, history)
    skill_prs = [p for p in prs if p["kind"] == "skill"]
    assert len(skill_prs) == 1
    assert skill_prs[0]["value"] == 11
    assert skill_prs[0]["previous"] == 8


def test_skill_pr_fires_on_better_reps_when_no_hold():
    history = [_skill_log("2026-05-01", [{"exerciseId": "pull-up", "holdSeconds": None, "reps": 6}])]
    new_log = _skill_log("2026-06-01", [{"exerciseId": "pull-up", "holdSeconds": None, "reps": 9}])
    prs = analytics.detect_prs(new_log, history)
    skill_prs = [p for p in prs if p["kind"] == "skill"]
    assert len(skill_prs) == 1
    assert skill_prs[0]["value"] == 9


def test_skill_pr_does_not_fire_when_not_better():
    history = [_skill_log("2026-05-01", [{"exerciseId": "pull-up", "holdSeconds": None, "reps": 10}])]
    new_log = _skill_log("2026-06-01", [{"exerciseId": "pull-up", "holdSeconds": None, "reps": 8}])
    prs = analytics.detect_prs(new_log, history)
    assert [p for p in prs if p["kind"] == "skill"] == []


# ---------------------------------------------------------------------------
# load_mix
# ---------------------------------------------------------------------------

def test_load_mix_sums_minutes_by_group_per_week():
    logs = [
        {"date": "2026-06-01", "weekId": "2026-W23", "sessionType": "run-easy", "minutes": 30,
         "strengthSets": [], "runSummary": {"distanceKm": 5, "avgPaceSecPerKm": 300}, "skillWork": []},
        {"date": "2026-06-02", "weekId": "2026-W23", "sessionType": "strength", "minutes": 50,
         "strengthSets": [{"exerciseId": "back-squat", "weight": 100, "reps": 5}],
         "runSummary": None, "skillWork": []},
        {"date": "2026-06-03", "weekId": "2026-W23", "sessionType": "skill", "minutes": 20,
         "strengthSets": [], "runSummary": None, "skillWork": [{"exerciseId": "front-lever-hold", "holdSeconds": 10, "reps": None}]},
        {"date": "2026-06-04", "weekId": "2026-W23", "sessionType": "mobility", "minutes": 15,
         "strengthSets": [], "runSummary": None, "skillWork": []},
        {"date": "2026-06-10", "weekId": "2026-W24", "sessionType": "run-long", "minutes": 60,
         "strengthSets": [], "runSummary": {"distanceKm": 12, "avgPaceSecPerKm": 340}, "skillWork": []},
    ]
    mix = analytics.load_mix(logs, ["2026-W23", "2026-W24"])
    assert len(mix) == 2
    week23 = next(m for m in mix if m["weekId"] == "2026-W23")
    assert week23["cardio"] == 30
    assert week23["strength"] == 50
    assert week23["skill"] == 20
    assert week23["other"] == 15
    week24 = next(m for m in mix if m["weekId"] == "2026-W24")
    assert week24["cardio"] == 60
    assert week24["strength"] == 0
    assert week24["skill"] == 0
    assert week24["other"] == 0


def test_load_mix_week_with_no_logs_is_all_zero():
    mix = analytics.load_mix([], ["2026-W30"])
    assert mix == [{"weekId": "2026-W30", "cardio": 0, "strength": 0, "skill": 0, "other": 0}]


# ---------------------------------------------------------------------------
# muscle_volume
# ---------------------------------------------------------------------------

def test_muscle_volume_counts_set_toward_each_target_muscle():
    exercises = {
        "back-squat": {"id": "back-squat", "targetMuscles": ["quads", "glutes", "adductors", "spinal-erectors"]},
    }
    logs = [
        {"date": "2026-06-01", "weekId": "2026-W23", "sessionType": "strength", "minutes": 45,
         "strengthSets": [{"exerciseId": "back-squat", "weight": 100, "reps": 5}],
         "runSummary": None, "skillWork": []},
    ]
    volume = analytics.muscle_volume(logs, exercises, "2026-W23")
    assert volume["quads"] == 1
    assert volume["glutes"] == 1
    assert volume["adductors"] == 1
    assert volume["spinal-erectors"] == 1


def test_muscle_volume_only_counts_requested_week():
    exercises = {
        "back-squat": {"id": "back-squat", "targetMuscles": ["quads", "glutes"]},
    }
    logs = [
        {"date": "2026-06-01", "weekId": "2026-W23", "sessionType": "strength", "minutes": 45,
         "strengthSets": [{"exerciseId": "back-squat", "weight": 100, "reps": 5}],
         "runSummary": None, "skillWork": []},
        {"date": "2026-06-10", "weekId": "2026-W24", "sessionType": "strength", "minutes": 45,
         "strengthSets": [{"exerciseId": "back-squat", "weight": 100, "reps": 5},
                           {"exerciseId": "back-squat", "weight": 100, "reps": 5}],
         "runSummary": None, "skillWork": []},
    ]
    volume = analytics.muscle_volume(logs, exercises, "2026-W23")
    assert volume["quads"] == 1
    assert volume["glutes"] == 1


def test_muscle_volume_multiple_sets_and_exercises_accumulate():
    exercises = {
        "back-squat": {"id": "back-squat", "targetMuscles": ["quads", "glutes"]},
        "bench-press": {"id": "bench-press", "targetMuscles": ["chest", "triceps"]},
    }
    logs = [
        {"date": "2026-06-01", "weekId": "2026-W23", "sessionType": "strength", "minutes": 45,
         "strengthSets": [
             {"exerciseId": "back-squat", "weight": 100, "reps": 5},
             {"exerciseId": "back-squat", "weight": 100, "reps": 5},
             {"exerciseId": "bench-press", "weight": 80, "reps": 5},
         ],
         "runSummary": None, "skillWork": []},
    ]
    volume = analytics.muscle_volume(logs, exercises, "2026-W23")
    assert volume["quads"] == 2
    assert volume["glutes"] == 2
    assert volume["chest"] == 1
    assert volume["triceps"] == 1


# ---------------------------------------------------------------------------
# streak
# ---------------------------------------------------------------------------

def test_streak_planned_free_and_kept_days_extend_streak():
    dated_events = {
        "2026-06-28": "kept",           # workout logged
        "2026-06-29": "free",           # planned rest day, nothing scheduled
        "2026-06-30": "kept",           # red-day recovery decision honored
        "2026-07-01": "free",
        "2026-07-02": "kept",
    }
    result = analytics.streak(dated_events, "2026-07-02")
    assert result == {"current": 5, "best": 5}


def test_streak_planned_missed_day_resets_current_but_not_best():
    dated_events = {
        "2026-06-20": "kept",
        "2026-06-21": "kept",
        "2026-06-22": "kept",
        "2026-06-23": "planned-missed",  # silent planned session skipped, resets streak
        "2026-06-24": "kept",
    }
    result = analytics.streak(dated_events, "2026-06-24")
    assert result == {"current": 1, "best": 3}


def test_streak_missing_dates_before_history_do_not_count():
    dated_events = {"2026-06-24": "kept"}
    result = analytics.streak(dated_events, "2026-06-24")
    assert result == {"current": 1, "best": 1}


# ---------------------------------------------------------------------------
# domain_scores
# ---------------------------------------------------------------------------

def _baseline_domain(base):
    return {"strength": {"level": base}}


def test_domain_score_decays_by_one_after_28_idle_days_but_not_below_base_minus_one():
    baseline = {"strength": {"level": 3}}
    events = [{"date": "2026-01-01", "domain": "strength", "kind": "exposure"}]
    scores = analytics.domain_scores(baseline, events, "2026-07-02")  # far more than 28 days idle
    assert scores["strength"]["base"] == 3
    assert scores["strength"]["score"] == 2  # base - 1, floor
    assert scores["strength"]["score"] >= 3 - 1


def test_domain_score_no_decay_within_28_days_of_exposure():
    baseline = {"strength": {"level": 3}}
    events = [{"date": "2026-06-20", "domain": "strength", "kind": "exposure"}]
    scores = analytics.domain_scores(baseline, events, "2026-06-25")  # 5 days idle, within 28
    # exposure itself counts as one positive event in the last 56 days: base + 0.5*1, no penalty
    assert scores["strength"]["score"] == 3.5


def test_domain_score_rises_with_recent_positive_events_capped_at_five():
    baseline = {"strength": {"level": 3}}
    events = [
        {"date": "2026-06-01", "domain": "strength", "kind": "pr"},
        {"date": "2026-06-15", "domain": "strength", "kind": "pr"},
        {"date": "2026-06-20", "domain": "strength", "kind": "skill-advance"},
        {"date": "2026-06-25", "domain": "strength", "kind": "exposure"},
    ]
    scores = analytics.domain_scores(baseline, events, "2026-06-30")
    # base 3 + 0.5*4 positive events (pr/pr/skill-advance/exposure all count) = 5, capped at 5
    assert scores["strength"]["score"] == 5
    assert len(scores["strength"]["evidence"]) == 4


def test_domain_score_events_older_than_56_days_do_not_count():
    baseline = {"strength": {"level": 3}}
    events = [{"date": "2026-01-01", "domain": "strength", "kind": "pr"}]
    scores = analytics.domain_scores(baseline, events, "2026-07-02")
    # event too old to count as positive, and also idle > 28 days -> base - 1
    assert scores["strength"]["score"] == 2


def test_domain_score_covers_all_nine_domains():
    baseline = {
        "strength": {"level": 3}, "hypertrophyOrPhysique": {"level": 2},
        "runningEndurance": {"level": 3}, "speedOrPower": {"level": 2},
        "mobility": {"level": 2}, "calisthenicsSkill": {"level": 1},
        "recovery": {"level": 3}, "nutritionConsistency": {"level": 2},
        "bodyMaintenance": {"level": 3},
    }
    scores = analytics.domain_scores(baseline, [], "2026-07-02")
    assert set(scores.keys()) == set(baseline.keys())
    for domain, entry in scores.items():
        assert entry["base"] == baseline[domain]["level"]


# ---------------------------------------------------------------------------
# all_time_stats
# ---------------------------------------------------------------------------

def test_all_time_stats_totals_workouts_hours_and_run_km():
    logs = [
        {"date": "2026-06-01", "sessionType": "strength", "minutes": 60,
         "strengthSets": [], "runSummary": None, "skillWork": []},
        {"date": "2026-06-02", "sessionType": "run-easy", "minutes": 30,
         "strengthSets": [], "runSummary": {"distanceKm": 5.0, "avgPaceSecPerKm": 300}, "skillWork": []},
        {"date": "2026-06-03", "sessionType": "run-long", "minutes": 90,
         "strengthSets": [], "runSummary": {"distanceKm": 12.5, "avgPaceSecPerKm": 340}, "skillWork": []},
    ]
    stats = analytics.all_time_stats(logs)
    assert stats["workouts"] == 3
    assert stats["hours"] == 3.0
    assert stats["runKm"] == 17.5


def test_all_time_stats_empty_logs():
    stats = analytics.all_time_stats([])
    assert stats == {"workouts": 0, "hours": 0.0, "runKm": 0.0}
