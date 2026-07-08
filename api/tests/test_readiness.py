from api import readiness

GOOD = {"sleepHours": 8, "sleepQuality": "good", "stress": "low", "soreness": "low",
        "pain": "none", "hrv": None, "restingHr": None, "motivation": 5}

def hist(n, hrv=60.0, rhr=50.0):
    return [{"hrv": hrv, "restingHr": rhr} for _ in range(n)]

def test_all_good_is_green_zero():
    r = readiness.evaluate(GOOD, [])
    assert (r["status"], r["score"]) == ("green", 0)

def test_yellow_boundary_at_three():
    c = {**GOOD, "sleepQuality": "okay", "stress": "medium", "soreness": "medium"}
    r = readiness.evaluate(c, [])
    assert (r["score"], r["status"]) == (3, "yellow")

def test_red_boundary_at_six():
    c = {**GOOD, "sleepHours": 5.0, "sleepQuality": "poor", "stress": "high"}
    r = readiness.evaluate(c, [])
    assert (r["score"], r["status"]) == (6, "red")

def test_concerning_pain_always_red_with_note():
    r = readiness.evaluate({**GOOD, "pain": "concerning"}, [])
    assert r["status"] == "red" and r["professionalSupportNote"]

def test_hrv_needs_five_entries():
    r = readiness.evaluate({**GOOD, "hrv": 30.0}, hist(4))
    f = next(x for x in r["factors"] if x["name"] == "hrv")
    assert f["points"] == 0 and "history" in f["note"]

def test_hrv_and_rhr_against_median():
    r = readiness.evaluate({**GOOD, "hrv": 55.0, "restingHr": 57.0}, hist(10))
    assert next(x for x in r["factors"] if x["name"] == "hrv")["points"] == 1      # 55 < 0.95*60=57, >= 0.85*60=51 -> 1 point
    assert next(x for x in r["factors"] if x["name"] == "restingHr")["points"] == 2  # 57 > 1.12*50

def test_recovery_guidance_on_yellow_and_red_but_not_green():
    green = readiness.evaluate(GOOD, [])
    assert green["recoveryGuidance"] == []
    yellow = readiness.evaluate({**GOOD, "sleepQuality": "okay", "stress": "medium", "soreness": "medium"}, [])
    assert yellow["status"] == "yellow"
    assert yellow["recoveryGuidance"]
    assert any("massage" in g.lower() for g in yellow["recoveryGuidance"])
    assert not any("stretch" in g.lower().split("skip")[0] for g in yellow["recoveryGuidance"])
    red = readiness.evaluate({**GOOD, "pain": "concerning"}, [])
    assert red["recoveryGuidance"]
