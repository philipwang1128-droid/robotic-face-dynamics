"""Analyze the Hu et al. recording with expanding, temporally separated folds."""
from hashlib import sha256
from io import BytesIO
from zipfile import ZipFile

import numpy as np
from PIL import Image

from .common import ROOT, table

STARTS = (120, 160, 200, 240, 280)
GAP = 10
BLOCK = 40
CHANNELS = ("C1", "C2", "C3", "C5", "C7")
TARGETS = ("chin_y", "dark50", "chin_left", "chin_right")
PENALTIES = (0.001, 0.01, 0.1, 0.3, 1.0, 3.0, 10.0, 30.0, 100.0)
SIMPLE = ("current", "previous", "lag2", "three_samples")


def read_members(archive=None):
    """Read only the named images and commands. Check both sources identically."""
    root = ROOT / "data"
    z = ZipFile(archive) if archive is not None else None
    try:
        read = z.read if z else lambda name: (root / name).read_bytes()
        records = {}
        for row in (root / "SHA256SUMS").read_text(encoding="ascii").splitlines():
            expected, name = row.split("  ")
            value = read(name)
            if sha256(value).hexdigest() != expected:
                raise ValueError(f"Input differs from the reference sample: {name}")
            records[name] = value
        return records
    finally:
        if z:
            z.close()


def edge(gray, left=44):
    """Parabolic refinement of the strongest downward brightness drop."""
    drop = -np.diff(gray[:, 92:, left:left + 17].mean(axis=2), axis=1)
    peak = drop.argmax(axis=1)
    if (peak == 0).any() or (peak == drop.shape[1] - 1).any():
        raise ValueError("Edge on boundary, change the measurement window")
    a, b, c = (drop[np.arange(len(peak)), peak + j] for j in (-1, 0, 1))
    return 92.5 + peak + 0.5 * (a - c) / (a - 2 * b + c)


def observations(archive=None):
    files = read_members(archive)
    actions = np.loadtxt(BytesIO(files["action.csv"]))
    if actions.shape != (320, 7) or not np.array_equal(actions[:, [2, 4]], actions[:, [3, 5]]):
        raise ValueError("Expected seven command columns with C3=C4 and C5=C6")
    rgb = np.stack([
        np.asarray(Image.open(BytesIO(files[f"128img/{i}.png"])).convert("RGB"))
        for i in range(320)
    ])
    gray = rgb.mean(axis=3)
    dark = (gray[:, 20:71, 25:113] < 50).sum(axis=(1, 2))
    targets = np.column_stack((edge(gray), dark, edge(gray, 41), edge(gray, 47)))
    return actions[:, [0, 1, 2, 4, 6]], targets, rgb


def lag(u, k):
    if k < 0:
        raise ValueError("Only causal lags are allowed")
    return u[np.maximum(0, np.arange(len(u)) - k)]


def lowpass(u, rho):
    state = u.astype(float, copy=True)
    for i in range(1, len(u)):
        state[i] = (1 - rho) * u[i] + rho * state[i - 1]
    return state


def ridge(x, y, stop, penalty=1.0):
    """Coefficients and offset in raw units. Train on [8, stop) only."""
    train, target = x[8:stop], y[8:stop]
    mu, sd = train.mean(axis=0), train.std(axis=0)
    sd[sd < 1e-12] = 1.0
    z = (train - mu) / sd
    mean_y = target.mean(axis=0)
    beta = np.linalg.solve(z.T @ z + penalty * np.eye(z.shape[1]), z.T @ (target - mean_y))
    raw = beta / sd[:, None]
    return raw, mean_y - mu @ raw


def predict(x, y, start, count=BLOCK, penalty=1.0):
    b, intercept = ridge(x, y, start - GAP, penalty)
    return x[start:start + count] @ b + intercept


def grids(u):
    fractional = {}
    for k in range(31):
        d, remainder = divmod(k, 10)
        f = remainder / 10
        fractional[f"{k/10:.1f}"] = (1 - f) * lag(u, d) + f * lag(u, d + 1)
    poles = {f"{r/20:.2f}": lowpass(u, r / 20) for r in range(19)}
    both = {f"{d}/{r}": lag(x, d) for d in range(4) for r, x in poles.items()}
    return {"fractional": fractional, "one_pole": poles, "delay_pole": both}


def choose(options, y, start):
    """Select each output's filter inside the outer training block."""
    origins = range(70, start - GAP, 20)
    if origins[-1] + 20 != start - GAP:
        raise ValueError("Inner and outer fold endpoints do not align")
    scores = []
    for x in options.values():
        differences = [predict(x, y, t, 20) - y[t:t + 20] for t in origins]
        scores.append(np.mean(np.abs(np.vstack(differences)), axis=0))
    scores = np.asarray(scores)
    selected = [list(options)[j] for j in scores.argmin(axis=0)]
    pred = np.column_stack([
        predict(options[key], y, start)[:, col] for col, key in enumerate(selected)
    ])
    return pred, selected, scores.min(axis=0)


def run(out, archive=None):
    u, y, images = observations(archive)
    x = np.hstack([lag(u, k) for k in range(3)])
    fixed = dict(zip(SIMPLE, (u, lag(u, 1), lag(u, 2), x)))
    tunable = grids(u)
    pred = {key: [] for key in [*fixed, *tunable]}
    coefs, params, scores = [], [], []
    for start in STARTS:
        for key, design in fixed.items():
            pred[key].append(predict(design, y, start))
        for key, opts in tunable.items():
            p, chosen, errors = choose(opts, y, start)
            pred[key].append(p)
            params.extend((start, key, *t) for t in zip(TARGETS, chosen, errors))
        for alpha in PENALTIES:
            beta, intercept = ridge(x, y, start - GAP, alpha)
            for j, channel in enumerate(CHANNELS):
                coefs.append([start, alpha, channel, *beta[j::5, 0], intercept[0]])
    pred = {name: np.vstack(rows) for name, rows in pred.items()}
    first = STARTS[0]
    actual = y[first:]
    for key, p in pred.items():
        for target, err in zip(TARGETS, (p - actual).T):
            scores.append([key, target, np.abs(err).mean(), np.sqrt(np.mean(err ** 2))])
    table(out / "model_scores.csv", ["model", "target", "mae", "rmse"], scores)
    table(out / "filter_selection.csv",
          ["test_start", "model", "target", "parameter", "inner_mae"], params)
    table(out / "chin_coefficients.csv",
          ["test_start", "penalty", "channel", "now", "lag1", "lag2", "intercept"], coefs)

    block_mae = {}
    sensitivity = []
    for alpha in PENALTIES:
        for name, design in fixed.items():
            p = np.vstack([predict(design, y, t, penalty=alpha) for t in STARTS])
            error = np.abs(p[:, 0] - actual[:, 0])
            by_block = error.reshape(len(STARTS), BLOCK).mean(axis=1)
            sensitivity.append([alpha, name, *by_block, error.mean()])
            if alpha == 1:
                block_mae[name] = by_block
    table(out / "pilot_mae.csv",
          ["penalty", "model", *[f"{s}-{s + BLOCK - 1}" for s in STARTS], "pooled_px"],
          sensitivity)
    # Change just the three C7 coefficients in raw units, without refitting.
    delta = x[first:, 4::5] @ [2.0, -4.0, 2.0]
    np.testing.assert_allclose(delta, 2 * np.diff(u[:, 4], n=2)[first - 2:], atol=1e-12)
    delta[np.abs(delta) < 1e-10] = 0
    table(out / "observations.csv", ["frame", *CHANNELS, *TARGETS],
          ([i, *v, *w] for i, (v, w) in enumerate(zip(u, y))))
    table(out / "predictions.csv", ["frame", "chin_y", *pred, "delta_C7_px"],
          ([i + first, row[0], *[p[i, 0] for p in pred.values()], delta[i]]
           for i, row in enumerate(actual)))
    return dict(images=images, commands=u, measured=y[:, 0], mae=block_mae,
                pred={name: p[:, 0] for name, p in pred.items()}, delta=delta)
