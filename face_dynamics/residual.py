"""A structured Volterra example and a small residual network, on synthetic data."""
from dataclasses import dataclass

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from scipy.optimize import minimize

from .common import table, weights

W = weights()
NOISE = 0.010
MODELS = ("physics", "linear_refit", "quadratic", "cubic", "residual_mlp")


@dataclass
class Trajectories:
    features: np.ndarray
    observed: np.ndarray
    clean: np.ndarray
    trial: np.ndarray


def quadratic_kernel(w=W, beta=0.5):
    """Symmetric matrix Q for beta * x * (u - x) = U.T @ Q @ U."""
    e = np.zeros_like(w)
    e[0] = 1
    return 0.5 * beta * (np.outer(w, e) + np.outer(e, w) - 2 * np.outer(w, w))


def trajectories(seed, count, frames=300):
    """Create windows separately to prevent overlap across trajectory boundaries."""
    rng = np.random.default_rng(seed)
    t = np.arange(frames + len(W) - 1) / 60
    windows = []
    for _ in range(count):
        freq = rng.uniform([0.25, 0.8, 1.8, 3.4], [0.8, 1.8, 3.4, 5.6])
        phase = rng.uniform(0, 2 * np.pi, size=4)
        amp = rng.uniform(0.5, 1.1, 4) * np.array([1.0, 0.85, 0.75, 0.55])
        u = np.sin(2 * np.pi * t[:, None] * freq + phase) @ amp
        u = u / np.max(abs(u)) * rng.uniform(0.75, 1.0)
        windows.append(sliding_window_view(u, len(W))[:, ::-1])
    inputs = np.vstack(windows)
    x = inputs @ W
    d = inputs[:, 0] - x
    clean = x + 0.5 * x * d - 0.2 * x ** 3
    y = clean + NOISE * rng.normal(size=clean.shape)
    return Trajectories(np.c_[x, d], y, clean, np.repeat(np.arange(count), frames))


def mlp(params, features):
    """Each unit has two input weights, a bias and an output weight. Anchor g(0)=0."""
    p = params.reshape(-1, 4)
    h = np.tanh(features @ p[:, :2].T + p[:, 2]) - np.tanh(p[:, 2])
    return h @ p[:, 3]


def objective(params, features, residual, penalty):
    """Penalized squared loss and analytic gradient, including the anchor term."""
    p = params.reshape(-1, 4)
    w, b, a = p[:, :2], p[:, 2], p[:, 3]
    t = np.tanh(features @ w.T + b)
    at_rest = np.tanh(b)
    h = t - at_rest
    err = h @ a - residual
    loss = 0.5 * (err @ err + penalty * (params @ params))
    da = h.T @ err
    dz = err[:, None] * a * (1.0 - t * t)
    db = dz.sum(0) - err.sum() * a * (1.0 - at_rest * at_rest)
    grad = np.column_stack((dz.T @ features, db, da)).ravel() + penalty * params
    return loss, grad


def polynomial(features, degree):
    x, d = features.T
    return np.stack([x ** (m - j) * d ** j for m in range(1, degree + 1)
                     for j in range(m + 1)], axis=1)


def fit(train, val):
    """Select architecture and weight penalty using validation trajectories only."""
    target = train.observed - train.features[:, 0]
    candidates = []
    for width in (4, 8):
        for penalty in (0.0001, 0.003, 0.03):
            init = np.random.default_rng(90 + width).normal(size=(width, 4)) * 0.65
            sol = minimize(objective, init.ravel(), args=(train.features, target, penalty),
                           jac=True, method="L-BFGS-B",
                           options=dict(ftol=2e-11, gtol=2e-6, maxiter=3500, maxcor=24))
            err = val.observed - val.features[:, 0] - mlp(sol.x, val.features)
            candidates.append((np.sqrt(np.mean(err ** 2)), penalty, width, sol))
    valid = [row for row in candidates if row[3].success]
    if not valid:
        raise RuntimeError("No residual network converged")
    best = min(valid, key=lambda row: row[0])
    coefs = [np.linalg.lstsq(polynomial(train.features, k), target, rcond=None)[0]
             for k in (1, 2, 3)]
    return best[3].x, coefs, candidates


def predict(data, params, coefs):
    z = data.features
    x = z[:, 0]
    models = [x + polynomial(z, k) @ c for k, c in enumerate(coefs, start=1)]
    return np.column_stack([x, *models, x + mlp(params, z)])


def run(out):
    train, val = trajectories(51, 10), trajectories(52, 3)
    params, coefs, candidates = fit(train, val)
    test = trajectories(53, 4)
    errors = []
    for rec in (train, val, test):
        pred = predict(rec, params, coefs)
        diff = pred - rec.observed[:, None]
        errors.append(np.sqrt(np.mean(diff ** 2, axis=0)))
    table(out / "residual_rmse.csv", ["model", "training", "validation", "test"],
          zip(MODELS, *errors))
    table(out / "network_selection.csv",
          ["width", "lambda", "validation_rmse", "converged", "selected"],
          ((width, reg, loss, opt.success, opt.x is params)
           for loss, reg, width, opt in candidates))
    table(out / "network_weights.csv", ["w_x", "w_d", "bias", "amplitude"],
          params.reshape(-1, 4))
    table(out / "simulated_test.csv",
          ["trajectory", "frame", "d", "observed", "clean", *MODELS],
          ([test.trial[i], i % 300, test.features[i, 1], test.observed[i], test.clean[i], *p]
           for i, p in enumerate(pred)))
    q = quadratic_kernel()
    table(out / "volterra.csv", ["lag", *[f"lag_{i}" for i in range(len(q))]],
          ([i, *row] for i, row in enumerate(q)))
    return dict(q=q, test=test, predictions=pred, rmse=errors[-1], width=len(params) // 4)
