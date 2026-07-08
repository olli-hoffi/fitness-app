"""Daily readiness scoring (pure). Transparent factor breakdown."""
from statistics import median

QUALITY = {"good": 0, "okay": 1, "poor": 2}
LEVEL = {"low": 0, "medium": 1, "high": 2}
PAIN = {"none": 0, "mild": 1, "concerning": 2}


def _sleep_points(hours: float) -> int:
    if hours >= 7:
        return 0
    return 1 if hours >= 5.5 else 2


def _motivation_points(m: int) -> int:
    if m >= 4:
        return 0
    return 1 if m == 3 else 2


# Evidence-ranked recovery techniques (DupuyEtAl2018): massage has the strongest
# effect on soreness and perceived fatigue; stretching is not a recovery modality.
_RECOVERY_GUIDANCE = [
    "Massage or self-massage (foam rolling) has the strongest recovery evidence.",
    "Cold-water immersion (about 10 to 15 C) eases soreness and fatigue.",
    "Compression garments help between hard sessions.",
    "Light active recovery (very easy movement) helps soreness.",
    "Protect sleep and rehydrate; skip static stretching as a recovery tool.",
]


def _recovery_guidance(status: str) -> list[str]:
    """Surface recovery techniques on a compromised day, ranked by evidence."""
    return list(_RECOVERY_GUIDANCE) if status in ("yellow", "red") else []


def _bio_points(value, history_values, low_is_bad: bool):
    values = [v for v in history_values if v is not None][-14:]
    if value is None:
        return 0, "no reading today"
    if len(values) < 5:
        return 0, "not enough history yet"
    med = median(values)
    ratio = value / med
    if low_is_bad:  # HRV
        if ratio >= 0.95:
            return 0, f"normal vs 14-day median {med:.0f}"
        return (1, "low vs baseline") if ratio >= 0.85 else (2, "very low vs baseline")
    # resting HR: high is bad
    if ratio <= 1.05:
        return 0, f"normal vs 14-day median {med:.0f}"
    return (1, "elevated vs baseline") if ratio <= 1.12 else (2, "high vs baseline")


def evaluate(check: dict, history: list) -> dict:
    hrv_pts, hrv_note = _bio_points(check.get("hrv"), [h.get("hrv") for h in history], True)
    rhr_pts, rhr_note = _bio_points(check.get("restingHr"), [h.get("restingHr") for h in history], False)
    factors = [
        {"name": "sleepHours", "points": _sleep_points(check["sleepHours"]), "note": f"{check['sleepHours']}h"},
        {"name": "sleepQuality", "points": QUALITY[check["sleepQuality"]], "note": check["sleepQuality"]},
        {"name": "stress", "points": LEVEL[check["stress"]], "note": check["stress"]},
        {"name": "soreness", "points": LEVEL[check["soreness"]], "note": check["soreness"]},
        {"name": "pain", "points": PAIN[check["pain"]], "note": check["pain"]},
        {"name": "hrv", "points": hrv_pts, "note": hrv_note},
        {"name": "restingHr", "points": rhr_pts, "note": rhr_note},
        {"name": "motivation", "points": _motivation_points(check["motivation"]), "note": str(check["motivation"])},
    ]
    score = sum(f["points"] for f in factors)
    concerning = check["pain"] == "concerning"
    status = "red" if concerning or score >= 6 else ("yellow" if score >= 3 else "green")
    return {"status": status, "score": score, "factors": factors,
            "professionalSupportNote": concerning,
            "recoveryGuidance": _recovery_guidance(status)}
