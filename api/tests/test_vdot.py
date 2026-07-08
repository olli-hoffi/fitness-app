"""Golden tests for the Daniels VDOT pace engine.

Anchors are transcribed from Daniels' Running Formula (3rd ed.):
- Table 5.1 (VDOT Values Associated With Running Times of Popular Distances)
- Table 5.2 (Training Intensities Based on Current VDOT), kilometre columns.
The engine is a closed-form model, so it should reproduce those rows within a
few seconds per km across a real runner's range.
"""
from api import vdot


def _mmss(text: str) -> int:
    parts = [int(p) for p in text.split(":")]
    if len(parts) == 3:
        h, m, s = parts
        return h * 3600 + m * 60 + s
    m, s = parts
    return m * 60 + s


# (distance_km, race_time, expected VDOT) from Table 5.1.
RACE_TO_VDOT = [
    (5.0, "19:57", 50),
    (10.0, "41:21", 50),
    (21.0975, "1:31:35", 50),
    (42.195, "3:10:49", 50),
    (1.609344, "5:50", 50),
    (5.0, "24:08", 40),
    (10.0, "50:03", 40),
    (5.0, "17:03", 60),
    (10.0, "35:22", 60),
    (5.0, "30:40", 30),
]


def test_vdot_from_race_matches_table_5_1():
    for km, time, expected in RACE_TO_VDOT:
        got = vdot.vdot_from_race(_mmss(time), km)
        assert abs(got - expected) <= 0.6, (km, time, round(got, 2), expected)


def test_vdot_rises_with_a_faster_time_over_the_same_distance():
    slower = vdot.vdot_from_race(_mmss("24:08"), 5.0)
    faster = vdot.vdot_from_race(_mmss("17:03"), 5.0)
    assert faster > slower


# Table 5.2 kilometre paces (seconds per km) at representative VDOTs.
# M/T/I are single columns; E is a range (fast..slow); R is derived from the
# per-400 m column (x2.5).
def test_paces_vdot_50_match_table_5_2():
    p = vdot.paces_from_vdot(50)
    assert abs(p["M"] - _mmss("4:31")) <= 5
    assert abs(p["T"] - _mmss("4:15")) <= 5
    assert abs(p["I"] - _mmss("3:55")) <= 5
    # E range 4:56 (fast) .. 5:34 (slow); single E sits inside it.
    assert _mmss("4:56") - 3 <= p["easyRange"]["fast"] <= _mmss("4:56") + 6
    assert _mmss("5:34") - 6 <= p["easyRange"]["slow"] <= _mmss("5:34") + 3
    assert p["easyRange"]["fast"] <= p["E"] <= p["easyRange"]["slow"]
    # R 400 m = 87 s -> 217.5 s/km.
    assert abs(p["R"] - 218) <= 6


def test_paces_vdot_60_match_table_5_2():
    p = vdot.paces_from_vdot(60)
    assert abs(p["M"] - _mmss("3:52")) <= 5
    assert abs(p["T"] - _mmss("3:40")) <= 5
    assert abs(p["I"] - _mmss("3:23")) <= 5
    # R 400 m = 75 s -> 187.5 s/km.
    assert abs(p["R"] - 188) <= 6


def test_paces_vdot_40_match_table_5_2():
    p = vdot.paces_from_vdot(40)
    assert abs(p["T"] - _mmss("5:06")) <= 6
    assert abs(p["I"] - _mmss("4:42")) <= 6


def test_zone_ordering_is_monotonic():
    # Faster (fewer s/km) to slower: R < I < T < M < E.
    for v in (40, 50, 60):
        p = vdot.paces_from_vdot(v)
        assert p["R"] < p["I"] < p["T"] < p["M"] < p["E"]


def test_six_second_rule_between_i_and_r():
    # R is ~6 s/400 m (15 s/km) faster than I.
    p = vdot.paces_from_vdot(55)
    assert p["I"] - p["R"] == 15
