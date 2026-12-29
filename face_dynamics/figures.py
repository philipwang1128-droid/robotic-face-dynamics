"""Draw every repository figure from computed results with no external fonts."""
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from . import inverse, pilot, pulses, sweep

INK, TEAL, RUST = "#122F42", "#00776C", "#B94420"
SLATE, RULE, BLUE = "#435E6D", "#DAE4E6", "#4261A5"


def canvas(section, title, note, height=4.7):
    plt.rcParams.update({
        "font.family": "DejaVu Sans", "font.size": 10, "text.color": INK,
        "axes.labelcolor": SLATE, "xtick.color": SLATE, "ytick.color": SLATE,
        "xtick.major.size": 0, "ytick.major.size": 0, "axes.axisbelow": True,
        "xtick.major.pad": 6, "ytick.major.pad": 5, "lines.solid_capstyle": "round",
        **{f"axes.spines.{side}": False for side in ("left", "bottom", "right", "top")},
    })
    f = plt.figure(figsize=(12, height), facecolor="white")
    f.text(0.038, 1 - 0.33 / height, section, color=TEAL, weight="bold", size=10)
    f.text(0.036, 1 - 0.76 / height, title, size=18, weight="bold")
    f.text(0.038, 0.24 / height, note, size=10, color=SLATE)
    return f


def panel(fig, box, title, unit=None):
    ax = fig.add_axes(box)
    ax.set_title(title, loc="left", pad=13, size=11, weight="bold")
    ax.grid(axis="y", color=RULE, lw=0.8)
    if unit:
        ax.set_xlabel(unit, labelpad=6)
    return ax


def legend(ax, where="best", ncol=1):
    ax.legend(loc=where, ncol=ncol, columnspacing=1.2, fontsize=9,
              frameon=True, facecolor="white", framealpha=0.92, edgecolor="none")


def save(f, dest):
    dest.parent.mkdir(exist_ok=True, parents=True)
    f.savefig(dest, dpi=150, metadata={"Software": "Robotic Face Dynamics"})
    plt.close(f)


def recording(r, folder):
    idx = [210, 220, 230]
    actual = r["measured"]
    f = canvas("01    /    PUBLIC RECORDING                                  HU ET AL.    ·    DRYAD",
               f"The chin edge moves {actual[230] - actual[210]:.2f} pixels in 20 frames",
               "The green mark spans columns 44–60. Image y increases downward. The measurement follows the contour at fixed columns.",
               4.28)
    for j, t in enumerate(idx):
        x = 0.039 + 0.164 * j
        ax = f.add_axes([x, 0.318, 0.154, 0.154 * 12 / 4.28])
        ax.imshow(r["images"][t], interpolation="nearest")
        ax.set_axis_off()
        for width, color in ((4.6, INK), (2.4, "#74FFE2")):
            ax.plot([43.5, 60.5], [actual[t]] * 2, lw=width, c=color)
        f.text(x + 0.077, 0.245, f"Frame {t}", ha="center", weight="bold", size=11)
        f.text(x + 0.077, 0.178, f"{actual[t]:.2f} px", ha="center", color=SLATE)
    a = panel(f, [0.598, 0.259, 0.356, 0.441], "Chin position (px)", "Frame index")
    t = np.arange(210, 231)
    a.plot(t, actual[t], "o-", color=TEAL, lw=2.3, ms=4)
    a.scatter(idx, actual[idx], s=69, c=INK, zorder=3, ec="white")
    a.set(xticks=t[::5], yticks=[113, 115, 117, 119], ylim=(120, 112.3))
    save(f, folder / "recording.png")

    f = canvas("02    /    PUBLIC RECORDING",
               "One previous command helps in all five blocks",
               "Perturbing three C7 weights by (+2, −4, +2) only changes predictions where the slope of that command changes.")
    a = panel(f, [0.085, 0.245, 0.37, 0.47], "Mean absolute error (px)", "First test frame")
    for key, label, col, mark in [
        ("current", "Current", SLATE, "o"), ("previous", "Previous", TEAL, "s"),
        ("three_samples", "Three samples", RUST, "^")
    ]:
        a.plot(pilot.STARTS, r["mae"][key], label=label, marker=mark, c=col, lw=2)
    a.set(ylim=(0.3, 1.2), xticks=pilot.STARTS, yticks=[0.4, 0.6, 0.8, 1])
    legend(a, "upper center", 3)
    b = panel(f, [0.571, 0.245, 0.39, 0.47], "Change in predicted position (px)", "Test frame")
    b.axhline(0, c=SLATE, lw=0.8)
    b.vlines(np.arange(120, 320), 0, r["delta"], lw=1.6, color=TEAL)
    b.set(xticks=[120, 160, 200, 240, 280, 319], ylim=(-0.22, 0.27))
    b.text(0.02, 0.92, f"{(r['delta'] == 0).sum()} of 200 unchanged", transform=b.transAxes, weight="bold")
    save(f, folder / "blocks.png")


def frequency(r, folder):
    f = canvas("03    /    SIMULATION",
               "A frequency sweep separates filtering from delay",
               "The right panel uses an extra 30 ms pole. The comparison uses the same noisy data for both fits.", 4.8)
    fine = np.geomspace(0.2, 11, 240)
    lines = sweep.response(fine, r["fit"])
    for j, title in enumerate(["Amplitude ratio", "Positive lag (degrees)"]):
        ax = panel(f, [0.07 + j * 0.311, 0.25, 0.251, 0.467], title, "Frequency (Hz)")
        scale = 1 if j == 0 else 180 / np.pi
        ax.semilogx(fine, lines[j] * scale, c=TEAL, lw=2.2)
        ax.scatter(sweep.TRAIN, r["observed"][j] * scale, c=INK, s=23, zorder=3)
        ax.minorticks_off()
        ax.set_xticks([0.25, 0.5, 1, 2, 5, 10], [".25", ".5", "1", "2", "5", "10"])
    b = panel(f, [0.701, 0.25, 0.257, 0.467], "Amplitude residual (SD)", "Frequency (Hz)")
    b.axhline(0, c=SLATE, lw=0.8)
    b.plot(sweep.TRAIN, r["missed"][0], "^-", c=RUST, label="Fit one pole")
    b.plot(sweep.TRAIN, r["corrected"][0], "o-", c=TEAL, label="Fit two poles")
    b.set(xticks=[0, 2, 4, 6, 8, 10], ylim=(-5, 6))
    legend(b, "upper right")
    save(f, folder / "sweep.png")


def kernels(r, folder):
    f = canvas("04    /    SIMULATION",
               "Correlated commands make individual weights unstable",
               f"Adjacent input correlation {r['correlation']:.3f}. Ridge penalty {r['ridge']:g} and truncation rank {r['rank']} were chosen on a separate trajectory.")
    a = panel(f, [0.084, 0.244, 0.397, 0.476], "Recovered weight", "Command age (frames)")
    a.plot(r["estimates"][:, 0], "o-", c=RUST, ms=3, label="Least squares")
    a.plot(inverse.TRUTH, "--", c=INK, lw=2.3, label="True")
    a.plot(r["estimates"][:, 1], "o-", c=TEAL, ms=3, lw=1.6, label="Ridge")
    a.set(xticks=[0, 4, 8, 12, 16, 20, 23])
    legend(a, "upper right")
    b = panel(f, [0.583, 0.244, 0.371, 0.476], "Singular value (log scale)", "Mode index")
    inds = np.arange(1, len(r["s"]) + 1)
    b.axvspan(0.8, r["rank"] + 0.5, color="#E4F3F1")
    b.semilogy(inds, r["s"], "o-", c=INK, ms=4)
    b.text(1.6, 0.23, "Retained", color=TEAL, weight="bold")
    b.minorticks_off()
    b.set(xticks=[1, 5, 10, 15, 20, 24], xlim=(0.8, 24.3))
    save(f, folder / "kernel.png")


def network(r, folder):
    f = canvas("05    /    SIMULATION",
               "Can a neural network recover the missing correction?",
               "The cubic model contains the true response law. Its test error is close to the network’s on four unseen simulated trajectories.",
               5.0)
    a = panel(f, [0.056, 0.225, 0.235, 0.495], "Quadratic kernel Q", "Lag j (frames)")
    q = r["q"]
    m = abs(q).max()
    im = a.imshow(q, cmap="RdBu", vmin=-m, vmax=m, interpolation="nearest")
    a.grid(False)
    a.set(xticks=[0, 5, 10, 15, 20], yticks=[0, 5, 10, 15, 20])
    cb = f.colorbar(im, cax=f.add_axes([0.292, 0.226, 0.01, 0.491]))
    cb.outline.set_visible(False)
    b = panel(f, [0.44, 0.225, 0.515, 0.495], "Correction to the first-order output", "Frame in test trajectory 1")
    base = r["predictions"][:150, 0]
    b.plot(r["test"].observed[:150] - base, ".", ms=4, c="#9BAFBA", label="Observed")
    b.plot(r["test"].clean[:150] - base, c=INK, lw=2.5, label="True")
    b.plot(r["predictions"][:150, -1] - base, "--", c=RUST, lw=1.8, label="Network")
    b.set_ylim(-0.14, 0.18)
    legend(b, "upper right", 3)
    save(f, folder / "residual.png")


def paired(curves, folder):
    f = canvas("06    /    PROPOSED EXPERIMENT    ·    SIMULATED RESPONSE",
               "Does the first gesture change the effect of the next?",
               "A 60 ms linear filter followed by y = x + 0.5x² gives a nonzero interaction. This alone cannot establish material hysteresis.")
    a = panel(f, [0.112, 0.239, 0.344, 0.492], "Four trials at a 30 ms gap", "Time from probe onset (ms)")
    u = pulses.contrast(30)[0]
    for j in range(4):
        a.plot(pulses.TIME, 3 - j + u[j] * 0.75, c=SLATE, lw=0.6)
        for signal, c in zip((u[1], u[2]), (TEAL, RUST)):
            mask = (u[j] > 0) & (signal > 0)
            a.plot(pulses.TIME[mask], 3 - j + u[j, mask] * 0.75, c=c, lw=2.3)
    a.set(xlim=(-170, 140), yticks=[0, 1, 2, 3], yticklabels=["A then B", "B only", "A only", "Rest"])
    b = panel(f, [0.568, 0.239, 0.385, 0.492], "Interaction C (normalized units)", "Time from probe onset (ms)")
    for (gap, values), color in zip(curves.items(), (RUST, TEAL)):
        b.plot(pulses.TIME, values, c=color, lw=2.4, label=f"{gap} ms gap")
    b.axhline(0, c=SLATE, ls=":", lw=1.2, label="Linear reference")
    b.set(xlim=(0, 300), ylim=(-0.001, 0.04))
    legend(b, "upper right")
    save(f, folder / "pulses.png")
