"""Macro target math and day scoring (pure)."""

PROTEIN_PER_KG = {"fat-loss": 2.2, "muscle-gain": 2.0, "maintain": 1.8}
GOAL_FACTOR = {"fat-loss": 0.85, "muscle-gain": 1.10, "maintain": 1.0}


def _activity_factor(hours: float) -> float:
    if hours < 3:
        return 1.4
    if hours <= 6:
        return 1.55
    return 1.7


def targets(profile: dict, weekly_training_hours: float) -> dict:
    w, h, a = profile["weightKg"], profile["heightCm"], profile["age"]
    bmr = 10 * w + 6.25 * h - 5 * a + (5 if profile["sex"] == "male" else -161)
    kcal = round(bmr * _activity_factor(weekly_training_hours) * GOAL_FACTOR[profile["goal"]])
    protein = round(PROTEIN_PER_KG[profile["goal"]] * w)
    fat = round(0.8 * w)
    carbs = max(0, (kcal - protein * 4 - fat * 9) // 4)
    water = int(round(35 * w / 250) * 250)
    return {"kcal": kcal, "proteinG": protein, "carbsG": int(carbs), "fatG": fat, "waterMl": water}


def day_totals(meals: list) -> dict:
    keys = ("kcal", "proteinG", "carbsG", "fatG")
    return {k: sum(m.get(k) or 0 for m in meals) for k in keys}


def day_on_target(totals: dict, targets_: dict) -> bool:
    kcal_ok = abs(totals.get("kcal", 0) - targets_["kcal"]) <= targets_["kcal"] * 0.10
    protein_ok = totals.get("proteinG", 0) >= targets_["proteinG"] * 0.90
    return kcal_ok and protein_ok


def rolling_weight(days: list):
    weights = [d["weightKg"] for d in sorted(days, key=lambda d: d["date"])[-7:]
               if d.get("weightKg")]
    return round(sum(weights) / len(weights), 1) if weights else None
