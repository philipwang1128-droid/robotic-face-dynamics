"""Shared numerical conventions and portable, diff-friendly tables."""
from pathlib import Path
import csv

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
# Synthetic examples only. At 2 Hz, M = 0.8 and apparent delay = 60 ms.
TAU = 0.75 / (4 * np.pi)
DELAY = 0.060 - np.arctan(0.75) / (4 * np.pi)


def weights(tau=TAU, delay=DELAY, n=24, fps=60):
    """Integrate a unit-gain exponential kernel over each held input.

    The newest input is index 0. The output is sampled at the end of the hold.
    No renormalization is applied to the finite tail.
    """
    if tau <= 0 or delay < 0 or fps <= 0 or n <= 0:
        raise ValueError("Require positive tau, fps and n, with delay >= 0")
    age = np.maximum(np.arange(n + 1) / fps - delay, 0.0)
    return -np.diff(np.exp(-age / tau))


def table(path, names, rows):
    """Write finite numbers with twelve significant digits and LF line endings."""
    path.parent.mkdir(parents=True, exist_ok=True)

    def format_cell(x):
        if isinstance(x, (float, np.floating)):
            if not np.isfinite(x):
                raise ValueError(f"Nonfinite entry in {path.name}")
            return f"{x:.12g}"
        return x

    with path.open("w", encoding="utf-8", newline="") as dst:
        writer = csv.writer(dst, lineterminator="\n")
        writer.writerow(names)
        for row in rows:
            cells = [format_cell(x) for x in row]
            if len(cells) != len(names):
                raise ValueError(f"Unexpected column count in {path.name}")
            writer.writerow(cells)
