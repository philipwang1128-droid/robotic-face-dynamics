"""Synthetic frequency sweeps with known noise in gain and positive phase lag."""
import numpy as np
from scipy.optimize import least_squares, brentq
from scipy.stats import chi2

from .common import TAU, DELAY, table

TRAIN = np.array([0.25, 0.5, 1, 1.5, 2, 2.5, 3.5, 5, 7, 10])
UNSEEN = np.array([0.4, 0.8, 1.2, 2.2, 3, 4, 6, 8, 9])
SIGMA = np.array([[0.02], [np.deg2rad(2)]])
TRUTH = (1.0, TAU, DELAY)


def response(f, params):
    """Return magnitude and unwrapped lag in radians. The fourth value adds a pole."""
    k, tau, delay, *extra = params
    omega = 2 * np.pi * np.asarray(f)
    mag = k / np.hypot(1, omega * tau)
    phase = np.arctan(omega * tau) + omega * delay
    for t in extra:
        mag /= np.hypot(1, omega * t)
        phase += np.arctan(omega * t)
    return np.array([mag, phase])


def fit(observed, two=False):
    start = [1, 0.06, 0.009] + ([0.02] if two else [])

    def residual(params):
        return ((observed - response(TRAIN, params)) / SIGMA).ravel()

    result = least_squares(residual, start, bounds=(0, np.inf),
                           ftol=1e-13, xtol=1e-13, gtol=1e-13)
    if not result.success:
        raise RuntimeError(result.message)
    return result.x, result.fun.reshape(2, -1)


def profile(tau, observed):
    """At fixed tau the remaining two nonnegative least-squares problems decouple."""
    w = 2 * np.pi * TRAIN
    unit = 1 / np.hypot(1, w * tau)
    gain = max(0, unit @ observed[0] / (unit @ unit))
    delay = max(0, w @ (observed[1] - np.arctan(w * tau)) / (w @ w))
    z = (observed - response(TRAIN, (gain, tau, delay))) / SIGMA
    return np.sum(z ** 2)


def harmonic_test(out):
    """Preserve the fundamental but inject a weak third harmonic. Both runs share noise."""
    angle = np.arange(600) / 60 * (4 * np.pi)
    base = np.column_stack([np.ones(len(angle)), np.sin(angle), np.cos(angle)])
    third = np.column_stack([np.sin(3 * angle), np.cos(3 * angle)])
    noise = np.random.default_rng(2026).normal(0, 0.02, len(angle))
    linear = 0.2 + 0.8 * np.sin(angle - 0.060 * 4 * np.pi) + noise
    mag, lag = response(6, TRUTH)
    cubic = linear + 0.05 * mag * np.sin(3 * angle - lag)
    rows = []
    for label, y in (("linear", linear), ("cubic_input", cubic)):
        coef = np.linalg.lstsq(base, y, rcond=None)[0]
        residual = y - base @ coef
        amp3 = np.linalg.norm(np.linalg.lstsq(third, residual, rcond=None)[0])
        r2 = 1 - np.sum(residual ** 2) / np.sum((y - y.mean()) ** 2)
        rows.append([label, np.linalg.norm(coef[1:]), r2, amp3])
    table(out / "harmonics.csv", ["system", "amplitude_2Hz", "r2", "residual_6Hz"], rows)


def run(out):
    noise = SIGMA * np.random.default_rng(42).normal(size=(2, len(TRAIN)))
    observed = response(TRAIN, TRUTH) + noise
    params, z = fit(observed)
    loss = np.sum(z ** 2)

    def boundary(tau):
        return profile(tau, observed) - loss - chi2.ppf(0.95, 1)

    interval = (brentq(boundary, 0.001, params[1]), brentq(boundary, params[1], 0.25))
    # Omit a 30 ms pole deliberately. Fit both structures to the same noisy sweep.
    true2 = (*TRUTH, 0.030)
    other = response(TRAIN, true2) + noise
    single, missed = fit(other)
    double, corrected = fit(other, two=True)
    validation = response(UNSEEN, true2) + SIGMA * np.random.default_rng(27).normal(
        size=(2, len(UNSEEN))
    )
    errors = [np.sqrt(np.mean(((validation - response(UNSEEN, p)) / SIGMA) ** 2))
              for p in (single, double)]
    table(out / "frequency_fit.csv",
          ["system", "model", "gain", "tau_ms", "delay_ms", "second_tau_ms",
           "weighted_sse", "unseen_standardized_rmse"],
          [["one_pole", "one_pole", params[0], *(1000 * params[1:]), "", loss, ""],
           ["two_pole", "one_pole", single[0], *(1000 * single[1:]), "",
            np.sum(missed ** 2), errors[0]],
           ["two_pole", "two_pole", double[0], *(1000 * double[1:]),
            np.sum(corrected ** 2), errors[1]]])
    table(out / "sweep.csv", ["hz", "amplitude", "lag_deg", "z_amplitude", "z_lag",
                              "missed_z_amp", "missed_z_lag", "corrected_z_amp", "corrected_z_lag"],
          zip(TRAIN, observed[0], np.rad2deg(observed[1]), *z, *missed, *corrected))
    table(out / "profile.csv", ["tau_ms", "delta_loss"],
          ((v, profile(v / 1000, observed) - loss) for v in np.linspace(45, 85, 401)))
    table(out / "tau_interval.csv", ["lower_ms", "estimate_ms", "upper_ms"],
          [np.array([interval[0], params[1], interval[1]]) * 1e3])
    harmonic_test(out)
    return dict(observed=observed, fit=params, interval=interval, missed=missed,
                corrected=corrected, errors=errors)
