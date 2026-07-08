from api import nutrition

PROFILE = {"heightCm": 180, "weightKg": 80, "age": 30, "sex": "male", "goal": "maintain"}

def test_maintain_targets_mifflin():
    t = nutrition.targets(PROFILE, weekly_training_hours=4)
    # BMR = 10*80 + 6.25*180 - 5*30 + 5 = 1780; * 1.55 = 2759
    assert t["kcal"] == 2759
    assert t["proteinG"] == 144          # 1.8 * 80
    assert t["fatG"] == 64               # 0.8 * 80
    assert t["carbsG"] == (2759 - 144 * 4 - 64 * 9) // 4
    assert t["waterMl"] == 2750          # 35*80=2800; 2800/250=11.2 rounds to 11 -> 2750

def test_fat_loss_cuts_15_percent_and_raises_protein():
    t = nutrition.targets({**PROFILE, "goal": "fat-loss"}, 4)
    assert t["kcal"] == round(2759 * 0.85)
    assert t["proteinG"] == 176          # 2.2 * 80

def test_day_on_target_boundaries():
    targets = {"kcal": 2000, "proteinG": 100, "carbsG": 200, "fatG": 60}
    assert nutrition.day_on_target({"kcal": 2200, "proteinG": 90}, targets)
    assert not nutrition.day_on_target({"kcal": 2201, "proteinG": 90}, targets)
    assert not nutrition.day_on_target({"kcal": 2000, "proteinG": 89}, targets)

def test_rolling_weight_last_seven():
    days = [{"date": f"2026-07-{d:02d}", "weightKg": w}
            for d, w in [(1, 80), (2, 81), (3, None), (4, 82)]]
    assert nutrition.rolling_weight(days) == 81.0
    assert nutrition.rolling_weight([]) is None
