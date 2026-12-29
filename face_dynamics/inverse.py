"""Known linear kernel, unknown weights. Validate on an independent excitation."""
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from scipy.signal import lfilter

from .common import table, weights

GRID = np.logspace(-7, 4, 221)
N = 600
TRUTH = weights()
METHODS = ["ols", "ridge", "tsvd", "curvature", "broadband_ols"]


def data(seed, pole):
    rng = np.random.default_rng(seed)
    u = rng.normal(size=N + 220)
    for _ in range(3):
        u = lfilter([1 - pole], [1, -pole], u)
    u = u[-(N + len(TRUTH) - 1):]
    u = (u - u.mean()) / u.std()
    x = sliding_window_view(u, len(TRUTH))[:, ::-1]
    return x, x @ TRUTH + 0.02 * rng.normal(size=N)


def rmse(x, y, candidates):
    return np.sqrt(np.mean((x @ candidates - y[:, None]) ** 2, axis=0))


def paths(x, y):
    """One column per regularization strength or truncation rank."""
    left, s, vt = np.linalg.svd(x, full_matrices=False)
    c = left.T @ y
    tol = max(x.shape) * np.finfo(float).eps * s[0]
    scaled = np.divide(c, s, out=np.zeros_like(s), where=s > tol)
    truncated = np.cumsum(vt.T * scaled[None, :], axis=1)
    ridge = vt.T @ ((s * c)[:, None] / (s[:, None] ** 2 + GRID))
    return s, ridge, truncated


def curvature_path(x, y):
    d2 = np.diff(np.eye(x.shape[1]), n=2, axis=0)
    rhs = np.r_[y, np.zeros(len(d2))]
    return np.column_stack([
        np.linalg.lstsq(np.vstack([x, np.sqrt(mu) * d2]), rhs, rcond=None)[0]
        for mu in GRID
    ])


def run(out):
    x, y = data(42, 0.8)
    xv, yv = data(43, 0.4)
    xt, yt = data(44, 0.0)
    # Same random innovations and output noise. Only the training spectrum changes.
    xb, yb = data(42, 0.0)
    s, ridge, trunc = paths(x, y)
    curvature = curvature_path(x, y)
    vr, vt, vc = [rmse(xv, yv, a) for a in (ridge, trunc, curvature)]
    j, k, m = vr.argmin(), vt.argmin(), vc.argmin()
    broad = np.linalg.lstsq(xb, yb, rcond=None)[0]
    est = np.column_stack([trunc[:, -1], ridge[:, j], trunc[:, k], curvature[:, m], broad])
    relative = np.linalg.norm(est - TRUTH[:, None], axis=0) / np.linalg.norm(TRUTH)
    test = rmse(xt, yt, est)
    table(out / "kernel.csv", ["lag", "truth", *METHODS],
          ((i, w, *row) for i, (w, row) in enumerate(zip(TRUTH, est))))
    table(out / "inverse_scores.csv",
          ["method", "penalty_or_rank", "validation_rmse", "broadband_test_rmse", "relative_error"],
          zip(METHODS, ["", GRID[j], k + 1, GRID[m], ""], rmse(xv, yv, est), test, relative))
    table(out / "singular_values.csv",
          ["rank", "singular_value", "tsvd_validation_rmse", "ridge_retention"],
          zip(range(1, len(s) + 1), s, vt, s ** 2 / (s ** 2 + GRID[j])))
    table(out / "regularization.csv", ["penalty", "ridge_val", "curvature_val"],
          zip(GRID, vr, vc))
    return dict(s=s, estimates=est, ridge=GRID[j], rank=k + 1, errors=relative, test=test,
                correlation=np.corrcoef(x[:, :2].T)[0, 1])
