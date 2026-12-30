# Robotic Face Dynamics

**Does a previous gesture change the response to the next command, or is the face still moving?**

Aikun Wang, Emory University · [中文说明](README.zh-CN.md) · [Methods](docs/methods.md) · [Proposed robot experiment](docs/protocol.md)

[**Open the interactive lab**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en) · [中文版](https://philipwang1128-droid.github.io/robotic-face-dynamics/)

In one public robot recording, the previous command predicted chin position better than the current command in all five test blocks. Adding a longer history helped on average, but the advantage nearly vanished under a different ridge penalty. That makes timing and excitation the first things I would change in a follow-up experiment.

![The chin edge in three recorded frames and its displacement over 20 samples](figures/recording.png)

*Images from [Hu et al., Dryad](https://doi.org/10.5061/dryad.j6q573nrc). The green strip tracks an image contour. Lip opening and actuator position were not measured in this analysis.*

## Try five linked experiments

Open `index.html` locally and select **EN**, or use the link above. The first chapter uses a public recording. The remaining chapters use simulated systems with known answers. Start with the main plots. Choose **Expand labs** or [open every in-depth experiment](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full) to inspect the controls below.

1. **Observe.** Compare frames **219 and 220**. All five commands match, while the measured chin edge differs by 0.343 pixels. Add a shift of 2 to the C7 weights and see the predictions change by 0 and 0.1564 px.
2. **Separate timing effects.** At 2 Hz compare the original system with a pure delay. Both appear 60 ms late, yet their amplitudes differ. Load the joint fit to ten frequencies.
3. **Reconstruct memory.** Inspect the weights implied by chapter 2. On a separate fixed benchmark, compare ordinary least squares, ridge, truncated SVD and changing the input. Carry the estimate to chapter 5.
4. **Test interaction.** Set β to zero. The first response can still be decaying when the interaction cancels. Try a longer gap with β restored.
5. **Compare residual models.** On new trajectories, compare physics alone with polynomial corrections and a small neural network. The optional transfer check scores the estimated and known kernels on the same 1,108 frames.

The six original figures are collected at the end. See [how the chapters share data](docs/explorer.md).

## What the recording supports

I used the same five command channels, image target, ridge penalty (1) and forward splits for each row below. The metric is mean absolute error in pixels. Lower values indicate better predictions.

| Model input | 120–159 | 160–199 | 200–239 | 240–279 | 280–319 | All 200 |
|---|---:|---:|---:|---:|---:|---:|
| Current | 0.766 | 0.988 | 0.924 | 0.617 | 0.448 | 0.749 |
| Previous | 0.666 | 0.629 | 0.652 | 0.475 | **0.387** | 0.562 |
| Current and two prior | **0.575** | **0.577** | **0.639** | **0.410** | 0.524 | **0.545** |

The one-sample offset reduced pooled error by **25.0%**. The three-sample model improved a further 2.9% overall, yet increased error by 0.137 pixels in the last block. At a penalty of 0.1, both history models rounded to 0.557 pixels. Percentages use [unrounded values](results/pilot_mae.csv).

![Mean absolute errors by test block and sensitivity to changing the weights](figures/blocks.png)

**Why the weights are ambiguous.** When a command follows a linear ramp, its second difference vanishes. Adding $(2,-4,2)$ to one channel’s three coefficients left **166 of 200** predictions unchanged. The remaining 34 samples still contain information. Useful predictions can coexist with weak evidence about how the response is distributed over time.

The five blocks belong to the same clip. The available files lack an independent command clock. A one-row shift cannot identify a physical delay in milliseconds. [Data provenance](data/README.md) · [Seven-model comparison](results/model_scores.csv) · [Per-frame predictions](results/predictions.csv)

## What controlled simulations add

These are separate synthetic systems with known parameters. Their time constants and errors do not describe the recorded robot.

| Question | Result in the reference run | Inspect |
|---|---|---|
| Can a sweep separate relaxation from delay? | The fit recovered 61.29 ms and 8.63 ms from a system with 59.68 ms and 8.79 ms. | [Figure](figures/sweep.png) · [Code](face_dynamics/sweep.py) |
| Can we recover a 24-sample kernel? | With smooth training inputs, ridge reduced relative kernel error from 66.2% to 11.7%. Broadband excitation reduced it to 1.2% even with ordinary least squares. | [Figure](figures/kernel.png) · [Code](face_dynamics/inverse.py) |
| Does a neural correction outperform a cubic? | Test RMSE was 0.00992 for the network and 0.00990 for the cubic. The generator includes a cubic term and noise with SD 0.010. | [Figure](figures/residual.png) · [Code](face_dynamics/residual.py) |

## The next experiment

For two successive pulses, compare the response to B after A with the response to B from rest.

$$
C(t) = [y_{AB}(t)-y_A(t)]-[y_B(t)-y_0(t)].
$$

![Four trial patterns and simulated paired-pulse interaction at two gaps](figures/pulses.png)

A linear response cancels under repeatable initial conditions, even with delay. A static nonlinear curve following a linear filter can produce a nonzero contrast. **The contrast alone cannot establish material hysteresis.** The [proposed experiment](docs/protocol.md) uses measured actuator position and synchronized exposure times to narrow the possible explanations. No hardware trial has been run here.

## Reproduce the analysis

Use Python 3.11 or 3.12 in a fresh environment. Run from the repository root.

```bash
python -m pip install -r requirements.txt
python -m face_dynamics
python -m unittest discover -s tests -v
```

The default run rebuilds all six figures, the numeric tables and a portable `build/explorer.html`. It leaves the committed reference results untouched. The analysis uses the included data subset and makes no network calls. To run only the recording analysis, use `python -m face_dynamics pilot`. In Spyder, open [reproduce.py](reproduce.py) and run the file.

[Reproduction guide](docs/reproduction.md) · [Data and attribution](data/README.md) · [Tests](tests) · [References](docs/references.md)

This is an independent analysis of a public recording. The repository contains no proprietary robot measurements, hardware drivers or company endorsement.
