"""Daniels VDOT pace engine (pure math, offline).

Turns a race performance into a VDOT fitness number (the Daniels-Gilbert model)
and a VDOT into Daniels' five training paces E/M/T/I/R in seconds per kilometre.

Validated against Daniels' Running Formula (3rd ed.) Table 5.1 (race time -> VDOT)
and Table 5.2 (VDOT -> training paces); the golden rows live in
api/tests/test_vdot.py. No file IO, no clock reads.
"""
import math

# Oxygen cost of running at velocity v (m/min), in ml/kg/min. Daniels-Gilbert
# economy curve; it reproduces the book's treadmill VO2cost table (e.g. 268 m/min
# -> 51.8 ml/kg/min) and, inverted, the Table 5.2 training paces.
_A = 0.000104
_B = 0.182258
_C = -4.60


def _vo2(v: float) -> float:
    return _C + _B * v + _A * v * v


def _velocity_for_vo2(vo2: float) -> float:
    """Invert _vo2: the positive root of A*v^2 + B*v + (C - vo2) = 0."""
    disc = _B * _B - 4 * _A * (_C - vo2)
    return (-_B + math.sqrt(disc)) / (2 * _A)


def _fractional_utilization(minutes: float) -> float:
    """Fraction of VO2max sustainable for a run of the given duration."""
    return (
        0.8
        + 0.1894393 * math.exp(-0.012778 * minutes)
        + 0.2989558 * math.exp(-0.1932605 * minutes)
    )


def vdot_from_race(seconds: float, km: float) -> float:
    """Daniels' 'pseudo-VO2max' from a race result: the VO2 cost of race pace
    divided by the fraction of VO2max sustainable for the race duration."""
    minutes = seconds / 60.0
    velocity = (km * 1000.0) / minutes  # m/min
    return _vo2(velocity) / _fractional_utilization(minutes)


# Representative fraction of VDOT (as a VO2 cost) for each training zone, tuned
# to Daniels' Table 5.2. T holds at 0.88 across the whole table; M and E drift
# slightly with fitness, so these fit best in a real runner's VDOT 40-65 band.
_ZONE_FRACTION = {
    "E": 0.70,   # easy / long, mid of the 0.635-0.735 pace band
    "M": 0.82,   # marathon pace
    "T": 0.88,   # threshold / tempo
    "I": 0.975,  # VO2max intervals
}
_EASY_FAST_FRACTION = 0.735
_EASY_SLOW_FRACTION = 0.635
# Daniels' 6-second rule: R pace is ~6 s/400 m (15 s/km) faster than I pace.
_R_OFFSET_PER_KM = 15


def _pace_for_fraction(vdot: float, fraction: float) -> int:
    velocity = _velocity_for_vo2(fraction * vdot)
    return round(60000.0 / velocity)  # seconds per km


def paces_from_vdot(vdot: float) -> dict:
    """Daniels E/M/T/I/R training paces in seconds per km, plus an easy range."""
    paces = {zone: _pace_for_fraction(vdot, frac) for zone, frac in _ZONE_FRACTION.items()}
    paces["R"] = paces["I"] - _R_OFFSET_PER_KM
    paces["easyRange"] = {
        "fast": _pace_for_fraction(vdot, _EASY_FAST_FRACTION),
        "slow": _pace_for_fraction(vdot, _EASY_SLOW_FRACTION),
    }
    return paces
