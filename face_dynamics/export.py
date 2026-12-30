"""Write a bilingual static lab. Only the portable copy embeds the test frames."""
import base64
import csv
import json

import numpy as np

from . import inverse
from .common import ROOT, DELAY, TAU
from .pilot import STARTS


def compact(x):
    return np.asarray(x).round(11).tolist()


def lab_tables(recording, results, full):
    """Use the current run for all studies, or the checked-in benchmarks in pilot mode."""
    def table(name, skip=0):
        source = results if full else ROOT / "results"
        with (source / f"{name}.csv").open(encoding="utf8") as f:
            reader = csv.reader(f)
            next(reader)
            return [[float(x) if x else None for x in row[skip:]] for row in reader]

    # Each row of modes contains one right singular vector times its OLS coefficient.
    # Ridge and TSVD can then be varied in the browser without a numerical library.
    x, y = inverse.data(42, 0.8)
    u, s, vt = np.linalg.svd(x, full_matrices=False)
    modes = (u.T @ y / s)[:, None] * vt
    with (results / "chin_coefficients.csv").open(encoding="utf8") as f:
        slopes = [[float(row[k]) for k in ("now", "lag1", "lag2")]
                  for row in csv.DictReader(f)
                  if row["channel"] == "C7" and float(row["penalty"]) == 1]
    # A grid of mean RGB intensities for the cover. All measurements use the original.
    grid = np.rint(recording["images"][220, :, :, :3].mean(axis=2)).astype(np.uint8)
    return {
        "grid": base64.b64encode(grid.tobytes()).decode("ascii"),
        "u": compact(recording["commands"]), "slopes": slopes,
        "truth": [1, float(1000*TAU), float(1000*DELAY)],
        "sweep": table("sweep"), "fit": table("frequency_fit", 2),
        "interval": table("tau_interval")[0], "harmonics": table("harmonics", 1),
        "singular": table("singular_values"), "modes": compact(modes),
        "kernel": table("kernel"), "inverse": table("inverse_scores", 1),
        "scores": table("residual_rmse", 1), "network": table("network_weights"),
        "trials": table("simulated_test", 2), "q": table("volterra", 1),
    }


def export(recording, dest, full=False):
    """Use the exact same scripts and styles on Pages and in the single-file copy."""
    first = STARTS[0]
    modes = ["current", "previous", "three_samples"]
    source = {
        "first": first,
        "y": recording["measured"][first:].round(10).tolist(),
        "pred": [recording["pred"][key].round(10).tolist() for key in modes],
        "delta": recording["delta"].round(12).tolist(),
    }
    results = dest / "results"
    for name, var, obj in [("explorer", "RECORDING", source),
                           ("lab", "STUDIES", lab_tables(recording, results, full))]:
        raw = json.dumps(obj, separators=(",", ":"), allow_nan=False)
        (results / f"{name}.js").write_text(f"window.{var}={raw};\n", encoding="utf-8")
    source["images"] = [
        "data:image/png;base64," + base64.b64encode(
            (ROOT / "data" / "128img" / f"{i + first}.png").read_bytes()
        ).decode("ascii")
        for i in range(len(source["y"]))
    ]
    source["plates"] = {}
    for name in ("recording", "blocks", "sweep", "kernel", "pulses", "residual"):
        base = dest if full or name in ("recording", "blocks") else ROOT
        image = (base / "figures" / f"{name}.png").read_bytes()
        source["plates"][name] = "data:image/png;base64," + base64.b64encode(image).decode("ascii")
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for name in ["results/explorer.js", "results/lab.js", "interaction.js",
                 "lab/charts.js", "lab/opening.js", "lab/chapters.js", "lab/app.js", "lab/style.css"]:
        tag = f'<script src="{name}"></script>'
        if name == "results/explorer.js":
            code = "window.RECORDING=" + json.dumps(source, separators=(",", ":")) + ";"
        else:
            code = ((dest if name.startswith("results/") else ROOT) / name).read_text(encoding="utf8")
        replacement = f"<script>{code}</script>"
        if name.endswith(".css"):
            tag = f'<link rel="stylesheet" href="{name}">'
            replacement = f"<style>{code}</style>"
        if html.count(tag) != 1:
            raise ValueError(f"Expected one include of {name}")
        html = html.replace(tag, replacement)
    (dest / "explorer.html").write_text(html, encoding="utf-8")
