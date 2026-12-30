"""Run from the repository root with python -m face_dynamics."""
import argparse
from pathlib import Path

from .common import ROOT


def run(study="all", out=ROOT / "build", archive=None):
    from . import export, figures, inverse, pilot, pulses, residual, sweep

    directory = Path(out)
    results, figures_dir = directory / "results", directory / "figures"
    results.mkdir(parents=True, exist_ok=True)
    if study in {"pilot", "all"}:
        p = pilot.run(results, archive)
        figures.recording(p, figures_dir)
        print("Public clip   MAE (px)",
              {name: round(float(v.mean()), 5) for name, v in p["mae"].items()})
        print("C7            unchanged", int((p["delta"] == 0).sum()), "/ 200")
    if study in {"sweep", "all"}:
        s = sweep.run(results)
        figures.frequency(s, figures_dir)
        k, tau, delay = s["fit"]
        print(f"Sim sweep     K={k:.5f}, tau={1000*tau:.3f} ms, delay={1000*delay:.3f} ms")
    if study in {"kernel", "all"}:
        r = inverse.run(results)
        figures.kernels(r, figures_dir)
        print(f"Sim kernel    ridge={r['ridge']:.3g}, TSVD rank={r['rank']}")
    if study in {"network", "all"}:
        n = residual.run(results)
        figures.network(n, figures_dir)
        print(f"Sim residual  cubic={n['rmse'][-2]:.5f}, network={n['rmse'][-1]:.5f}")
    if study in {"pulses", "all"}:
        c = pulses.run(results)
        figures.paired(c, figures_dir)
        print("Sim pulses    peak C by gap (ms)", {gap: round(float(v.max()), 6)
                                                     for gap, v in c.items()})
    if study in {"pilot", "all"}:
        export.export(p, directory, full=study == "all")
    print("Results in", directory.resolve())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", nargs="?", default="all",
                        choices=["all", "pilot", "sweep", "kernel", "network", "pulses"])
    parser.add_argument("--out", type=Path, default=ROOT / "build",
                        help="output folder (default: build/)")
    parser.add_argument("--archive", type=Path, help="optional original real_data.zip")
    args = parser.parse_args()
    if args.archive and args.study not in {"pilot", "all"}:
        parser.error("--archive only applies to pilot or all")
    run(args.study, args.out, args.archive)


if __name__ == "__main__":
    main()
