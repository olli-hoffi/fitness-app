"""Baseline interpreter (pure): turns flat onboarding answers into the planning baseline.

interpret() is the contract between the onboarding wizard (Task 11/12) and the
planner (Task 7). It does no file IO and no datetime.now() calls; every date it
needs comes from the answers dict.
"""
from api import nutrition, vdot

DOMAINS = (
    "strength", "hypertrophyOrPhysique", "runningEndurance", "speedOrPower",
    "mobility", "calisthenicsSkill", "recovery", "nutritionConsistency", "bodyMaintenance",
)


def pace_zones(race_seconds: int, race_km: float) -> dict:
    """Daniels E/M/T/I/R training paces (seconds per km) from a race result."""
    return vdot.paces_from_vdot(vdot.vdot_from_race(race_seconds, race_km))


def race_vdot(race_seconds: int, race_km: float) -> float:
    """The VDOT fitness number implied by a race result, rounded for storage."""
    return round(vdot.vdot_from_race(race_seconds, race_km), 1)


def hr_zones(age: int, resting_hr: int | None = None) -> list[dict]:
    max_hr = 220 - age
    bounds = [(0.50, 0.60), (0.60, 0.70), (0.70, 0.80), (0.80, 0.90), (0.90, 1.00)]
    zones = []
    for i, (lo_pct, hi_pct) in enumerate(bounds, start=1):
        if resting_hr is not None:
            hrr = max_hr - resting_hr
            lo = round(resting_hr + lo_pct * hrr)
            hi = round(resting_hr + hi_pct * hrr)
        else:
            lo = round(lo_pct * max_hr)
            hi = round(hi_pct * max_hr)
        zones.append({"zone": i, "lo": lo, "hi": hi})
    return zones


def _resolve_skill_node(profile_input: dict, tree: dict) -> str:
    """First node (in tree order) whose prerequisites are all owned.

    Nodes with an empty prerequisites list are excluded from this scan (every
    profile trivially "owns" the empty set, which would always match the
    entry node); if no node with nonempty prerequisites matches, fall back to
    the tree's first node.
    """
    owned = set(profile_input.get("prerequisitesOwned") or [])
    nodes = tree.get("nodes") or []
    for node in nodes:
        prereqs = node.get("prerequisites") or []
        if prereqs and all(p in owned for p in prereqs):
            return node["id"]
    return nodes[0]["id"] if nodes else None


def _capacity(answers: dict) -> dict:
    training_days = answers["trainingDays"]
    base = min(len(training_days), answers["sessionsPerWeekRecent"] + 1)
    base = min(base, 4)
    penalties = 0
    if answers["sleepDuration"] < 6.5 or answers["sleepQuality"] == "poor":
        penalties += 1
    if answers["stressLevel"] == "high":
        penalties += 1
    if answers["sorenessPattern"] == "high":
        penalties += 1
    max_hard = max(0, base - penalties)
    return {
        "maxHardSessionsPerWeek": max_hard,
        "trainingDays": training_days,
        "longSessionDay": answers["longSessionDay"],
        "restDay": answers["restDay"],
    }


def _recovery_status(answers: dict) -> str:
    if answers["painStatus"] == "concerning" or answers["illness"]:
        return "red"
    yellow_hits = 0
    if answers["sleepQuality"] == "poor" or answers["sleepDuration"] < 6.5:
        yellow_hits += 1
    if answers["stressLevel"] == "high":
        yellow_hits += 1
    if answers["sorenessPattern"] == "high":
        yellow_hits += 1
    if answers["painStatus"] == "mild":
        yellow_hits += 1
    return "yellow" if yellow_hits >= 2 else "green"


def _recovery_profile(answers: dict) -> dict:
    return {
        "recoveryStatus": _recovery_status(answers),
        "sleepDuration": answers["sleepDuration"],
        "sleepQuality": answers["sleepQuality"],
        "stressLevel": answers["stressLevel"],
        "sorenessPattern": answers["sorenessPattern"],
        "painStatus": answers["painStatus"],
        "hrvAvailable": answers["hrvAvailable"],
        "restingPulseAvailable": answers["restingPulseAvailable"],
        "lastDeloadISO": answers["lastDeloadISO"],
        "planBreakers": answers["planBreakers"],
        "recoveryPractices": answers["recoveryPractices"],
    }


def _safety_flags(answers: dict) -> list[str]:
    flags = []
    if answers["painNow"] == "concerning" or answers["painStatus"] == "concerning":
        flags.append("concerning pain reported")
    if answers["illness"]:
        flags.append("active illness reported")
    if answers.get("medicalRestrictions"):
        flags.append(f"medical restriction: {answers['medicalRestrictions']}")
    if answers.get("avoidMovements"):
        flags.append(f"movements to avoid: {', '.join(answers['avoidMovements'])}")
    return flags


def _domains(answers: dict) -> dict:
    levels = answers.get("perDomainLevels") or {}
    return {
        domain: {
            "level": levels.get(domain, 2),
            "evidence": "self-estimate at onboarding",
            "limiter": None,
        }
        for domain in DOMAINS
    }


def _planning_confidence(answers: dict) -> str:
    has_benchmarks = bool(answers.get("runBenchmark")) or bool(answers.get("strengthLevel"))
    if not has_benchmarks or answers["consistency"] == "restarting":
        return "low"
    if has_benchmarks and answers["consistency"] == "steady":
        return "high"
    return "medium"


def _running_source(answers: dict) -> tuple[int, float] | None:
    """The race result paces derive from: a run benchmark, else the event target."""
    bench = answers.get("runBenchmark")
    if bench:
        return bench["seconds"], bench["distanceKm"]
    event = answers.get("event")
    if event and event.get("targetSeconds") and event.get("distanceKm"):
        return event["targetSeconds"], event["distanceKm"]
    return None


def _pace_zones(answers: dict) -> dict | None:
    source = _running_source(answers)
    return pace_zones(*source) if source else None


def _vdot(answers: dict) -> float | None:
    source = _running_source(answers)
    return race_vdot(*source) if source else None


def _skill_profiles(answers: dict, skills_content: dict) -> list[dict]:
    profiles = []
    for profile_input in answers.get("skillProfilesInput") or []:
        tree = skills_content.get(profile_input["skillId"], {})
        current_node_id = _resolve_skill_node(profile_input, tree)
        profiles.append({
            "skillId": profile_input["skillId"],
            "currentNodeId": current_node_id,
            "bestNotes": profile_input.get("bestNotes", ""),
            "limiter": profile_input.get("limiter"),
            "jointFlags": profile_input.get("jointFlags") or [],
            "weeklyFrequency": profile_input.get("weeklyFrequency"),
            "priority": profile_input.get("priority"),
        })
    return profiles


def _nutrition_profile(answers: dict) -> dict:
    return {
        "heightCm": answers["heightCm"],
        "weightKg": answers["weightKg"],
        "age": answers["age"],
        "sex": answers["sex"],
        "proteinConsistency": answers["proteinConsistency"],
        "restrictions": answers["restrictions"],
        "trackingFriction": answers["trackingFriction"],
    }


def _preferences(answers: dict) -> dict:
    return {
        "enjoys": answers["enjoys"],
        "avoids": answers["avoids"],
        "coachingStyle": answers["coachingStyle"],
        "metricsSensitivity": answers["metricsSensitivity"],
    }


def interpret(answers: dict, skills_content: dict) -> dict:
    safety_flags = _safety_flags(answers)

    weekly_training_hours = answers["weeklyCardioHours"] + answers["weeklyStrengthHours"]
    goal = answers.get("bodyCompositionGoal") or "maintain"
    nutrition_profile = _nutrition_profile(answers)
    nutrition_targets = nutrition.targets(
        {**nutrition_profile, "goal": goal},
        weekly_training_hours=weekly_training_hours,
    )

    baseline = {
        "primaryMode": answers["primaryMode"],
        "domains": _domains(answers),
        "capacity": _capacity(answers),
        "recoveryProfile": _recovery_profile(answers),
        "skillProfiles": _skill_profiles(answers, skills_content),
        "safetyFlags": safety_flags,
        "nutritionTargets": nutrition_targets,
        "nutritionProfile": nutrition_profile,
        "paceZones": _pace_zones(answers),
        "vdot": _vdot(answers),
        "hrZones": hr_zones(answers["age"], None),
        "priorityMix": answers.get("priorityMix"),
        "planningConfidence": _planning_confidence(answers),
        "preferences": _preferences(answers),
    }

    if safety_flags:
        baseline["forceBlockType"] = "return-to-training"

    return baseline
