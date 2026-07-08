"""Step 5 of the planner: weave skill work into the assembled sessions.

Primary skills open a session's main work while the athlete is fresh; secondary
and block-priority skills get an appended skill block with the node's drills and
stop conditions. Drill exercises pass the same joint and equipment filter as
everything else. Pure logic.
"""
from api.planner import sessions as sessions_mod


def _node_for(profile: dict, tree: dict) -> dict | None:
    nodes = tree.get("nodes") or []
    for node in nodes:
        if node["id"] == profile.get("currentNodeId"):
            return node
    return nodes[0] if nodes else None


def _resolve_drill(drill: dict | None, exercises: dict, joint_flags: set,
                   equipment: list | None) -> dict | None:
    if not drill:
        return None
    resolved, note = sessions_mod.resolve_exercise(
        drill["exerciseId"], exercises, joint_flags, equipment
    )
    if resolved is None:
        return None
    out = {"exerciseId": resolved, "dosage": drill.get("dosage", "")}
    if resolved != drill["exerciseId"]:
        out["substitutedFor"] = drill["exerciseId"]
        out["note"] = note
    return out


def _candidate_sessions(week_sessions: list[dict]) -> list[dict]:
    """Non-rest, non-run sessions, skill days first, then strength, then the rest."""
    order = {"skill": 0, "strength": 1, "mobility": 2, "recovery": 3}
    eligible = [
        s
        for s in week_sessions
        if s["type"] != "rest" and not s["type"].startswith("run")
    ]
    return sorted(eligible, key=lambda s: (order.get(s["type"], 4), s["date"]))


def insert(week_sessions: list[dict], baseline: dict, content_bundle: dict,
           warnings: list) -> str:
    """Mutates the sessions in place; returns one explanation line."""
    exercises = content_bundle["exercises"]
    skills_content = content_bundle["skills"]
    equipment = baseline.get("equipment")
    joint_flags = {
        flag
        for profile in baseline.get("skillProfiles") or []
        for flag in profile.get("jointFlags") or []
    }

    notes = []
    for profile in baseline.get("skillProfiles") or []:
        tree = skills_content.get(profile["skillId"])
        if not tree:
            warnings.append(f"Skill {profile['skillId']} is not in the content library; skipped.")
            continue
        node = _node_for(profile, tree)
        if not node:
            continue
        drills = node.get("drills") or {}
        current = _resolve_drill(drills.get("current"), exercises, joint_flags, equipment)
        regression = _resolve_drill(drills.get("regression"), exercises, joint_flags, equipment)
        progression = _resolve_drill(drills.get("progression"), exercises, joint_flags, equipment)
        if current is None:
            current, regression = regression, None
        if current is None:
            warnings.append(
                f"No safe drill available for {tree.get('name', profile['skillId'])} "
                f"at node {node['id']}; skill work skipped this week."
            )
            continue

        frequency = max(1, profile.get("weeklyFrequency") or 1)
        candidates = _candidate_sessions(week_sessions)

        if profile.get("priority") == "primary":
            targets = candidates[:frequency]
            for session in targets:
                opener = []
                if regression:
                    opener.append(
                        {
                            **regression,
                            "skillId": profile["skillId"],
                            "skillNodeId": node["id"],
                            "note": "Preparation drill before the skill work.",
                        }
                    )
                opener.append(
                    {
                        **current,
                        "skillId": profile["skillId"],
                        "skillNodeId": node["id"],
                        "note": "Skill work first, while you are fresh.",
                    }
                )
                session["mainWork"] = opener + session["mainWork"]
            if targets:
                notes.append(
                    f"{tree.get('name', profile['skillId'])} opens {len(targets)} session(s)"
                )
        else:
            targets = [s for s in candidates if s.get("skillBlock") is None][:frequency]
            for session in targets:
                session["skillBlock"] = {
                    "skillId": profile["skillId"],
                    "skillName": tree.get("name", profile["skillId"]),
                    "nodeId": node["id"],
                    "nodeName": node.get("name", node["id"]),
                    "drill": current,
                    "regression": regression,
                    "progression": progression,
                    "stopConditions": node.get("stopConditions") or [],
                }
            if targets:
                notes.append(
                    f"{tree.get('name', profile['skillId'])} block added to "
                    f"{len(targets)} session(s)"
                )
            elif frequency:
                warnings.append(
                    f"No free session for the {tree.get('name', profile['skillId'])} "
                    "skill block this week."
                )

    if not notes:
        return "Skill work: none scheduled this week."
    return "Skill work: " + "; ".join(notes) + ". Stop conditions travel with each drill."
