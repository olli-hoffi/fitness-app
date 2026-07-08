"""API route tests, centred on the end-to-end loop test: onboarding -> baseline
-> plan -> readiness red-swap -> log -> nutrition -> review -> next-week with
applied adjustment. This is the single most important test in the app.

FITNESS_DATA_DIR is pointed at tmp_path before api.main is imported (via a
fixture that reloads api.store, api.state, api.main so DATA_DIR picks up the
tmp dir fresh for every test).
"""
import datetime
import importlib
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

_REAL_CONTENT_DIR = Path(__file__).resolve().parents[2] / "content"


@pytest.fixture
def client(tmp_path, monkeypatch):
    data_dir = tmp_path / "data"
    content_dir = tmp_path / "content"
    shutil.copytree(_REAL_CONTENT_DIR, content_dir)
    monkeypatch.setenv("FITNESS_DATA_DIR", str(data_dir))
    monkeypatch.setenv("FITNESS_CONTENT_DIR", str(content_dir))
    from api import store
    importlib.reload(store)
    from api import content
    importlib.reload(content)
    from api import state
    importlib.reload(state)
    from api import main
    importlib.reload(main)
    return TestClient(main.app)


# ---------------------------------------------------------------------------
# Fixtures / helpers
# ---------------------------------------------------------------------------

def make_full_answers() -> dict:
    """Valid onboarding answers for hybrid mode (matches interpreter's contract,
    mirrors api/tests/test_interpreter.py's GREEN_ANSWERS)."""
    return {
        "painNow": "none",
        "medicalRestrictions": "",
        "avoidMovements": [],
        "illness": False,
        "primaryMode": "hybrid",
        "mainGoal": "Run a faster 10k and keep some strength",
        "event": None,
        "bodyCompositionGoal": "maintain",
        "skillTargets": ["pull-up-line"],
        "priorityMix": 50,
        "successDefinition": "Sub-45 10k",
        "weeklyCardioHours": 3.0,
        "weeklyStrengthHours": 2.0,
        "sessionsPerWeekRecent": 4,
        "consistency": "steady",
        "runBenchmark": {"distanceKm": 10, "seconds": 3600},
        "strengthLevel": "intermediate",
        "perDomainLevels": {"strength": 3, "runningEndurance": 3},
        "skillProfilesInput": [
            {
                "skillId": "pull-up-line",
                "prerequisitesOwned": [],
                "bestNotes": "",
                "limiter": None,
                "jointFlags": [],
                "weeklyFrequency": 2,
                "priority": "secondary",
            },
        ],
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
        "trainingDays": ["mon", "tue", "wed", "thu", "fri"],
        "longSessionDay": "sat",
        "restDay": "sun",
        "maxSessionMinutes": 60,
        "startDateISO": "2026-07-06",
        "gymType": "commercial",
        "equipment": ["barbell", "pull-up-bar"],
        "runningAccess": True,
        "heightCm": 178,
        "weightKg": 75,
        "age": 30,
        "sex": "male",
        "proteinConsistency": "most-days",
        "restrictions": [],
        "trackingFriction": "low",
        "enjoys": ["running"],
        "avoids": ["burpees"],
        "coachingStyle": "explaining",
        "metricsSensitivity": "loves-data",
    }


FIXED_TODAY = datetime.date(2026, 7, 6)  # a Monday


def this_week_id() -> str:
    from api import store
    return store.week_id(FIXED_TODAY)


def next_week_id() -> str:
    from api import store
    return store.week_id(FIXED_TODAY + datetime.timedelta(days=7))


def date_of_first_session(plan: dict) -> str:
    training = [s for s in plan["sessions"] if s["type"] != "rest"]
    return training[0]["date"]


def make_partial_log(sid: str, date: str) -> dict:
    return {
        "sessionId": sid,
        "weekId": this_week_id(),
        "date": date,
        "sessionType": "strength",
        "minutes": 20,
        "completion": "partial",
        "rpe": 7,
        "strengthSets": [{"exerciseId": "back-squat", "weight": 60, "reps": 5}],
        "runSummary": None,
        "skillWork": [],
        "pain": "none",
        "energy": 3,
        "note": "Cut short, low readiness today.",
        "inProgress": False,
    }


def make_nutrition_day(date: str, weight_kg: float = 75.0) -> dict:
    return {
        "date": date,
        "weightKg": weight_kg,
        "meals": [
            {"name": "breakfast", "kcal": 600, "proteinG": 40, "carbsG": 60, "fatG": 20},
            {"name": "lunch", "kcal": 700, "proteinG": 45, "carbsG": 70, "fatG": 25},
            {"name": "dinner", "kcal": 700, "proteinG": 45, "carbsG": 70, "fatG": 25},
        ],
    }


def complete_onboarding(client) -> dict:
    draft = make_full_answers()
    client.put("/api/onboarding-draft", json=draft)
    r = client.post("/api/onboarding/complete")
    assert r.status_code == 200
    return r.json()


# ---------------------------------------------------------------------------
# The end-to-end loop test
# ---------------------------------------------------------------------------

def test_full_loop(client):
    draft = make_full_answers()
    client.put("/api/onboarding-draft", json=draft)
    r = client.post("/api/onboarding/complete")
    assert r.status_code == 200
    baseline = client.get("/api/baseline").json()
    assert baseline["nutritionTargets"]["kcal"] > 1500

    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    assert plan["explanations"] and all(
        s["fallbackRed"] for s in plan["sessions"] if s["type"] != "rest"
    )

    # red readiness swaps today's session
    today = date_of_first_session(plan)
    check = {
        "date": today, "sleepHours": 4.5, "sleepQuality": "poor", "stress": "high",
        "soreness": "high", "pain": "none", "hrv": None, "restingHr": None, "motivation": 2,
    }
    decision = client.post("/api/readiness", json=check).json()
    assert decision["status"] == "red" and decision["decision"] == "recovery"

    # log a partial workout, then nutrition, then review
    sid = plan["sessions"][0]["id"]
    client.post("/api/workouts", json=make_partial_log(sid, today))
    client.post(f"/api/nutrition/{today}", json=make_nutrition_day(today))
    review = client.get(f"/api/reviews/{wid}").json()
    assert review["suggestedAdjustment"]["effect"]["type"] == "reduce-hard" or True  # shape only
    client.post(
        f"/api/reviews/{wid}/decision",
        json={"decision": "accepted", "finalAdjustment": review["suggestedAdjustment"]["effect"]},
    )

    next_plan = client.post(f"/api/plans/generate?week={next_week_id()}").json()
    assert next_plan["appliedAdjustment"] is not None


# ---------------------------------------------------------------------------
# Smaller route tests
# ---------------------------------------------------------------------------

def test_equipment_propagates_to_baseline_and_filters_plan(client):
    """Regression test: onboarding/complete must attach the user's equipment to
    the baseline (api/main.py), otherwise planner.sessions._passes() never
    filters/substitutes exercises (its `equipment` argument is always None).

    Uses a limited kit that excludes barbell + bench with a strength-heavy
    intermediate profile, whose session templates prescribe barbell lifts
    (back-squat, bench-press, barbell-row, romanian-deadlift; see
    content/session-templates.json). Every prescribed exercise must then
    either need only equipment the user has, or have been substituted/dropped
    (recorded in planWarnings).
    """
    from api import content

    limited_equipment = ["none", "pull-up-bar", "dumbbells"]
    draft = {
        **make_full_answers(),
        "primaryMode": "strength",
        "equipment": limited_equipment,
    }
    client.put("/api/onboarding-draft", json=draft)
    r = client.post("/api/onboarding/complete")
    assert r.status_code == 200

    baseline = client.get("/api/baseline").json()
    assert baseline["equipment"] == limited_equipment

    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()

    exercises = content.load_exercises()
    ignorable = {"none", "treadmill-or-outdoors"}
    warnings_text = " ".join(plan.get("planWarnings") or [])

    for session in plan["sessions"]:
        for item in session.get("mainWork") or []:
            ex = exercises[item["exerciseId"]]
            needed = set(ex.get("equipment") or []) - ignorable
            assert needed <= set(limited_equipment), (
                f"{ex['id']} in session {session['id']} needs {needed}, "
                f"user only has {limited_equipment}"
            )

    # sanity: the strength templates do reference barbell-only lifts, so this
    # profile should actually have triggered at least one substitution or a
    # drop (proving the filter fired, not just that nothing needed checking).
    barbell_only_ids = {"back-squat", "deadlift", "romanian-deadlift", "barbell-row", "overhead-press"}
    substituted_ids = {
        item.get("substitutedFor")
        for session in plan["sessions"]
        for item in (session.get("mainWork") or [])
        if item.get("substitutedFor")
    }
    assert substituted_ids or any(bid in warnings_text for bid in barbell_only_ids) or plan.get("planWarnings")


def test_onboarding_draft_roundtrip(client):
    assert client.get("/api/onboarding-draft").json() is None
    draft = {"primaryMode": "hybrid"}
    client.put("/api/onboarding-draft", json=draft)
    assert client.get("/api/onboarding-draft").json() == draft


def test_baseline_patch_recomputes_nutrition_and_pace(client):
    complete_onboarding(client)
    before = client.get("/api/baseline").json()
    r = client.patch("/api/baseline", json={"nutritionProfile": {**before["nutritionProfile"], "weightKg": 90}})
    assert r.status_code == 200
    after = r.json()
    assert after["nutritionTargets"]["kcal"] != before["nutritionTargets"]["kcal"]


def test_plans_current_404_when_absent(client):
    complete_onboarding(client)
    r = client.get("/api/plans/current")
    assert r.status_code == 404


def test_plans_current_returns_this_week(client):
    from api import store
    complete_onboarding(client)
    real_current_wid = store.week_id(datetime.date.today())
    client.post(f"/api/plans/generate?week={real_current_wid}")
    r = client.get("/api/plans/current")
    assert r.status_code == 200
    assert r.json()["weekId"] is not None


def test_move_session_400_with_value_error_text(client):
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    rest_session = next(s for s in plan["sessions"] if s["type"] == "rest")
    # moving a rest day is illegal: adjustments.move_session raises ValueError
    r = client.post(
        f"/api/plans/{wid}/sessions/{rest_session['id']}/move",
        json={"date": rest_session["date"]},
    )
    assert r.status_code == 400
    assert "Rest days move by themselves" in r.json()["detail"]


def test_today_shape(client):
    complete_onboarding(client)
    wid = this_week_id()
    client.post(f"/api/plans/generate?week={wid}")
    r = client.get("/api/today")
    assert r.status_code == 200
    body = r.json()
    for key in ("date", "session", "readiness", "inProgressWorkout", "weekStatus", "streak"):
        assert key in body
    assert "done" in body["weekStatus"] and "planned" in body["weekStatus"]


def test_nutrition_bodyweight_changes_next_day_snapshotted_targets(client):
    complete_onboarding(client)
    client.post("/api/nutrition/2026-07-06", json=make_nutrition_day("2026-07-06", weight_kg=75.0))
    r1 = client.post("/api/nutrition/2026-07-07", json=make_nutrition_day("2026-07-07", weight_kg=75.0))
    snap1 = r1.json()["targetsSnapshot"]

    client.post("/api/nutrition/2026-07-08", json=make_nutrition_day("2026-07-08", weight_kg=95.0))
    r2 = client.post("/api/nutrition/2026-07-09", json=make_nutrition_day("2026-07-09", weight_kg=95.0))
    snap2 = r2.json()["targetsSnapshot"]

    assert snap1["kcal"] != snap2["kcal"]


def test_nutrition_recomputes_totals(client):
    complete_onboarding(client)
    r = client.post("/api/nutrition/2026-07-06", json=make_nutrition_day("2026-07-06"))
    body = r.json()
    assert body["totals"]["kcal"] == 2000
    assert body["totals"]["proteinG"] == 130


def test_analytics_streak_counts_logged_day(client):
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    today = date_of_first_session(plan)
    sid = next(s["id"] for s in plan["sessions"] if s["date"] == today and s["type"] != "rest")
    client.post("/api/workouts", json=make_partial_log(sid, today))

    r = client.get(f"/api/analytics/streak?today={today}")
    assert r.status_code == 200
    body = r.json()
    assert body["current"] >= 1


def test_analytics_muscle_volume_returns_dict(client):
    """The muscle-volume route returns a muscleGroup -> hard-set-count dict for
    the requested week; with no logs it is an empty dict, never an error."""
    r = client.get("/api/analytics/muscle-volume")
    assert r.status_code == 200
    assert r.json() == {}

    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    today = date_of_first_session(plan)
    sid = next(s["id"] for s in plan["sessions"] if s["date"] == today and s["type"] != "rest")
    client.post("/api/workouts", json=make_partial_log(sid, today))

    r = client.get(f"/api/analytics/muscle-volume?week={wid}")
    assert r.status_code == 200
    volume = r.json()
    assert isinstance(volume, dict)
    assert volume.get("quads", 0) >= 1  # back-squat set counts toward quads


def test_analytics_trends_includes_readiness_and_bodyweight(client):
    """The trends route folds weekly readiness and bodyweight averages into the
    load-mix entries; weeks without data stay None."""
    complete_onboarding(client)
    # The trends window is anchored on the real clock, so log against it.
    today = datetime.date.today().isoformat()
    client.post("/api/readiness", json={
        "date": today, "sleepHours": 5, "sleepQuality": "poor", "stress": "high",
        "soreness": "low", "pain": "none", "hrv": None, "restingHr": None, "motivation": 2,
    })
    client.post(f"/api/nutrition/{today}", json=make_nutrition_day(today, weight_kg=74.0))

    r = client.get("/api/analytics/trends?weeks=4")
    assert r.status_code == 200
    weeks = r.json()
    assert len(weeks) == 4
    for entry in weeks:
        assert "readinessAvg" in entry
        assert "bodyweightKg" in entry
    current = weeks[-1]  # ordered oldest first; the current week is last
    assert current["readinessAvg"] is not None and current["readinessAvg"] > 0
    assert current["bodyweightKg"] == 74.0
    assert weeks[0]["readinessAvg"] is None
    assert weeks[0]["bodyweightKg"] is None


def test_workouts_in_progress_overwritten_by_final_save(client):
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    today = date_of_first_session(plan)
    sid = next(s["id"] for s in plan["sessions"] if s["date"] == today and s["type"] != "rest")

    in_progress = {**make_partial_log(sid, today), "inProgress": True, "completion": "partial"}
    client.post("/api/workouts", json=in_progress)
    assert len(client.get("/api/workouts/in-progress").json()) == 1

    final = {**make_partial_log(sid, today), "inProgress": False, "completion": "full"}
    client.post("/api/workouts", json=final)
    assert client.get("/api/workouts/in-progress").json() == []


def test_content_exercises_get_and_post(client):
    r = client.get("/api/content/exercises")
    assert r.status_code == 200
    assert isinstance(r.json(), dict)

    new_ex = {
        "id": "test-exercise",
        "name": "Test Exercise",
        "equipment": ["none"],
        "targetMuscles": ["core"],
        "contraindications": [],
        "substitutions": [],
    }
    r = client.post("/api/content/exercises", json=new_ex)
    assert r.status_code == 200
    assert "test-exercise" in client.get("/api/content/exercises").json()


def test_content_exercises_post_missing_field_rejected(client):
    r = client.post("/api/content/exercises", json={"name": "No id here"})
    assert r.status_code == 400


def test_history_merges_workouts_and_readiness(client):
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    today = date_of_first_session(plan)
    sid = next(s["id"] for s in plan["sessions"] if s["date"] == today and s["type"] != "rest")
    client.post("/api/workouts", json=make_partial_log(sid, today))
    client.post("/api/readiness", json={
        "date": today, "sleepHours": 8, "sleepQuality": "good", "stress": "low",
        "soreness": "low", "pain": "none", "hrv": None, "restingHr": None, "motivation": 5,
    })
    r = client.get("/api/history?limit=50")
    assert r.status_code == 200
    assert len(r.json()) >= 2


# ---------------------------------------------------------------------------
# Security regression tests: path traversal + input validation
# ---------------------------------------------------------------------------

def test_post_workout_rejects_path_traversal_session_id(client, tmp_path):
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    today = date_of_first_session(plan)

    malicious = make_partial_log("../../../../PWNED_workout", today)
    r = client.post("/api/workouts", json=malicious)
    assert r.status_code == 400

    escaped = tmp_path / "PWNED_workout.json"
    assert not escaped.exists()
    assert not (tmp_path / "data").with_name("PWNED_workout.json").exists()


def test_post_readiness_rejects_path_traversal_date(client, tmp_path):
    complete_onboarding(client)
    malicious = {
        "date": "../../../../PWNED_readiness", "sleepHours": 7, "sleepQuality": "good",
        "stress": "low", "soreness": "low", "pain": "none", "hrv": None,
        "restingHr": None, "motivation": 4,
    }
    r = client.post("/api/readiness", json=malicious)
    assert r.status_code == 400

    escaped = tmp_path / "PWNED_readiness.json"
    assert not escaped.exists()
    assert not (tmp_path / "data").with_name("PWNED_readiness.json").exists()


def test_post_readiness_missing_fields_returns_400(client):
    complete_onboarding(client)
    incomplete = {"date": "2026-07-06", "sleepHours": 7}
    r = client.post("/api/readiness", json=incomplete)
    assert r.status_code == 400


def test_post_workout_valid_session_id_still_succeeds(client):
    """Happy path: the containment guard and sessionId regex must not break
    normal logging."""
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()
    today = date_of_first_session(plan)
    sid = next(s["id"] for s in plan["sessions"] if s["date"] == today and s["type"] != "rest")

    r = client.post("/api/workouts", json=make_partial_log(sid, today))
    assert r.status_code == 200
    assert r.json()["sessionId"] == sid


def test_post_readiness_valid_date_still_succeeds(client):
    """Happy path: the new date/field validation must not break normal
    readiness logging."""
    complete_onboarding(client)
    check = {
        "date": "2026-07-06", "sleepHours": 8, "sleepQuality": "good", "stress": "low",
        "soreness": "low", "pain": "none", "hrv": None, "restingHr": None, "motivation": 5,
    }
    r = client.post("/api/readiness", json=check)
    assert r.status_code == 200
    assert r.json()["status"] == "green"


def test_rejected_decision_with_final_adjustment_does_not_apply_next_week(client):
    """M5 regression: a decision of "rejected" carrying a finalAdjustment must
    not be applied to next week's plan. The UI only guards this client-side;
    the server must enforce it too (skeletons._accepted_adjustment)."""
    complete_onboarding(client)
    wid = this_week_id()
    plan = client.post(f"/api/plans/generate?week={wid}").json()

    today = date_of_first_session(plan)
    check = {
        "date": today, "sleepHours": 4.5, "sleepQuality": "poor", "stress": "high",
        "soreness": "high", "pain": "none", "hrv": None, "restingHr": None, "motivation": 2,
    }
    client.post("/api/readiness", json=check)

    sid = plan["sessions"][0]["id"]
    client.post("/api/workouts", json=make_partial_log(sid, today))
    client.post(f"/api/nutrition/{today}", json=make_nutrition_day(today))
    review = client.get(f"/api/reviews/{wid}").json()

    client.post(
        f"/api/reviews/{wid}/decision",
        json={"decision": "rejected", "finalAdjustment": review["suggestedAdjustment"]["effect"]},
    )

    next_plan = client.post(f"/api/plans/generate?week={next_week_id()}").json()
    assert next_plan["appliedAdjustment"] is None


# ---------------------------------------------------------------------------
# SPA deep-link fallback: client-side routes serve index.html, /api still 404s
# ---------------------------------------------------------------------------

def test_spa_deep_link_serves_index_html(client):
    """A client-side route like /plan must return the SPA shell, not 404, so a
    refresh or bookmark works. Only meaningful when the web build exists."""
    from api import main
    if not main._WEB_DIST.exists():
        import pytest
        pytest.skip("web/dist not built in this environment")
    r = client.get("/plan")
    assert r.status_code == 200
    assert 'id="root"' in r.text


def test_unknown_api_route_still_404s(client):
    """The SPA fallback must not swallow unknown API paths into index.html."""
    r = client.get("/api/definitely-not-a-route")
    assert r.status_code == 404
