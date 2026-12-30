# Reproduction guide

Run all commands from the top-level folder. The bundled input is enough for every experiment. Nothing in the analysis contacts a robot, downloads weights or sends data.

## Quick start

On macOS or Linux, with Python 3.11 or 3.12 installed, run

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m face_dynamics
python -m unittest discover -s tests -v
```

In Spyder, install the dependencies into the interpreter Spyder uses. Open [reproduce.py](../reproduce.py) and run the entire file. Figures are saved to disk. The plotting backend does not require a desktop session.

Open `index.html` in the repository for the checked-in explorer. After a run, `build/explorer.html` is the regenerated, self-contained version. It embeds the 200 evaluation frames, all six research figures and all numerical data for [the five chapters](explorer.md). Reading a GitHub preview of the HTML source does not execute it.

## Run a single study

| Command | What it produces |
|---|---|
| `python -m face_dynamics pilot` | Image measurements, rolling fits, filter selection, coefficient sensitivity, figures 1 and 2, offline viewer |
| `python -m face_dynamics sweep` | Joint fit, profile interval, second-pole challenge and harmonic residuals, figure 3 |
| `python -m face_dynamics kernel` | 24-tap recovery with smooth and broadband training, figure 4 |
| `python -m face_dynamics network` | Residual model selection, trained weights, Volterra matrix, held-out trajectories, figure 5 |
| `python -m face_dynamics pulses` | Four trial responses at two gaps and the subtraction test, figure 6 |

Use `--out another_folder` to change the output location. Existing matching files in that location are replaced. Defaults go to `build/`. To cross-check against an original download, run

```bash
python -m face_dynamics pilot --archive /path/to/real_data.zip --out archive_run
```

Only the named entries in [the manifest](../data/SHA256SUMS) are read, without extracting an archive. If a member fails verification, restore the released dataset or the tracked copy. See [data notes](../data/README.md).

## Find a result

| Data | Files |
|---|---|
| Image extraction and prediction | [Observations](../results/observations.csv), [frame predictions](../results/predictions.csv), [all models](../results/model_scores.csv) |
| Sensitivity and validation | [Block MAE](../results/pilot_mae.csv), [coefficients](../results/chin_coefficients.csv), [filter choices](../results/filter_selection.csv) |
| Frequency study | [Sweep](../results/sweep.csv), [model fits](../results/frequency_fit.csv), [profile](../results/profile.csv), [interval](../results/tau_interval.csv), [third harmonic](../results/harmonics.csv) |
| Inverse problem | [Weights](../results/kernel.csv), [singular values](../results/singular_values.csv), [penalty paths](../results/regularization.csv), [test metrics](../results/inverse_scores.csv) |
| Hybrid model | [RMSE](../results/residual_rmse.csv), [validation](../results/network_selection.csv), [network weights](../results/network_weights.csv), [test predictions](../results/simulated_test.csv), [quadratic kernel](../results/volterra.csv) |
| Proposed pulse study | [Simulated trials and contrasts](../results/pulses.csv) |

Positive image y points downward. The pilot scores are in pixels except the `dark50` count. Sweep times are in milliseconds where named, phase is exported in degrees and residuals are in standard deviations. The kernel and residual experiments use dimensionless input and output. The pulse table uses normalized displacement. A blank validation cell denotes a comparison that was not made.

## Numerical checks

The reference run used Python 3.12.16, NumPy 2.3.5, SciPy 1.17.0, Matplotlib 3.10.8 and Pillow 13.0.0. To reduce BLAS variation, set `OPENBLAS_NUM_THREADS=1` and `OMP_NUM_THREADS=1` before starting Python. For the same direct dependencies, install `requirements-reference.txt` in Python 3.12. The default [requirements](../requirements.txt) also allow compatible newer releases.

All pseudo-random simulations use fixed NumPy generators. The sweep uses seeds 42 and 27, the harmonic test 2026, the kernel study 42–44, the residual study 51–53 and network initialization 90 plus layer width. L-BFGS-B may take different optimization paths on other numerical libraries. The tests compare the network within a tolerance and the regression baselines more tightly.

After a full run, an optional check using Node.js 20 or newer compares the viewer calculations to the Python results.

```bash
node tests/check_explorer.cjs build
```

The [workflow](../.github/workflows/check.yml) runs the experiments and checks on pushes and pull requests. A local run of the same commands exercises the numerical tests without access to GitHub. To refresh tracked results deliberately, run `python -m face_dynamics --out .` and inspect the diff before committing.
