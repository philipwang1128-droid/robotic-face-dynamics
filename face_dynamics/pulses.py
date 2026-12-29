"""Four condition contrast. Units are milliseconds and normalized displacement."""
import numpy as np
from scipy.signal import lfilter

from .common import table

TIME = np.arange(-650, 401)
WIDTH = 120


def pulse(start):
    phase = (TIME - start) / WIDTH
    return np.where((phase >= 0) & (phase < 1), np.sin(np.pi * phase) ** 2, 0.0)


def contrast(gap, tau=60.0, beta=0.5):
    """The pulse B starts at time zero. Update x using the preceding 1 ms hold."""
    if not 0 <= gap <= 500 or tau <= 0:
        raise ValueError("Gap must be between 0 and 500 ms and tau must be positive")
    a = pulse(-gap - WIDTH)
    b = pulse(0)
    inputs = np.vstack([np.zeros_like(a), a, b, a + b])
    rho = np.exp(-1 / tau)
    state = lfilter([0, 1 - rho], [1, -rho], inputs, axis=1)
    y = state + beta * state ** 2
    effect = (y[3] - y[1]) - (y[2] - y[0])
    return inputs, state, y, effect


def run(out):
    curves, rows = {}, []
    for gap in (30, 180):
        u, x, y, effect = contrast(gap)
        linear = x[3] - x[1] - x[2] + x[0]
        np.testing.assert_allclose(linear, 0, atol=1e-12)
        np.testing.assert_allclose(effect, x[1] * x[2], atol=1e-12)
        curves[gap] = effect
        rows.extend(zip([gap] * len(TIME), TIME, u[1], u[2], *y, linear, effect))
    table(out / "pulses.csv",
          ["gap_ms", "time_ms", "u_A", "u_B", "y0", "yA", "yB", "yAB", "linear_C", "C"],
          rows)
    return curves
