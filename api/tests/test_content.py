from api import content

REQUIRED_MODES = {"hybrid", "running-event", "running-base", "strength",
                  "calisthenics-skill", "body-composition", "recovery", "maintenance",
                  "marathon"}
REQUIRED_SKILLS = {"pull-up-line", "muscle-up", "handstand", "handstand-push-up",
                   "front-lever", "back-lever", "l-sit", "pistol-squat"}

def test_exercises_load_and_are_consistent():
    exs = content.load_exercises()
    assert 60 <= len(exs) <= 90
    for ex in exs.values():
        for key in ("id", "name", "domain", "setup", "execution", "progressionRule"):
            assert ex.get(key), f"{ex.get('id')} missing {key}"
        for sub in ex["substitutions"]:
            assert sub in exs, f"{ex['id']} substitution {sub} unknown"

def test_skill_trees_complete_and_reference_real_exercises():
    skills, exs = content.load_skills(), content.load_exercises()
    assert set(skills) == REQUIRED_SKILLS
    all_nodes = {n["id"] for t in skills.values() for n in t["nodes"]}
    for tree in skills.values():
        assert 4 <= len(tree["nodes"]) <= 6
        for node in tree["nodes"]:
            for kind in ("regression", "current", "progression"):
                assert node["drills"][kind]["exerciseId"] in exs
            assert node["stopConditions"]
            for pre in node["prerequisites"]:
                assert pre in all_nodes

def test_muscle_up_requires_pull_up_line_node():
    skills = content.load_skills()
    pull_ids = {n["id"] for n in skills["pull-up-line"]["nodes"]}
    first = skills["muscle-up"]["nodes"][0]
    assert set(first["prerequisites"]) & pull_ids

def test_skeletons_cover_all_modes_and_templates_cover_all_types():
    skels, templates = content.load_skeletons(), content.load_templates()
    assert set(skels) == REQUIRED_MODES
    used_types = {s["type"] for sk in skels.values() for s in sk["slots"]}
    for t in used_types:
        levels = {tpl["level"] for tpl in templates.get(t, [])}
        assert {"beginner", "intermediate", "advanced"} <= levels, f"type {t} missing levels"
    assert not any(s["intensity"] == "hard" for s in skels["recovery"]["slots"])

def test_templates_have_fallbacks_and_real_exercises():
    exs, templates = content.load_exercises(), content.load_templates()
    for tpls in templates.values():
        for tpl in tpls:
            assert tpl["fallbackYellow"] and tpl["fallbackRed"]
            for block in tpl["mainWork"]:
                assert block["exerciseId"] in exs
