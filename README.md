# Robotic Face Dynamics

[![Open the English interactive lab](docs/assets/lab-en.svg)](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en) [![打开中文交互实验](docs/assets/lab-zh.svg)](https://philipwang1128-droid.github.io/robotic-face-dynamics/)

[English lab · all controls](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full)　·　[中文网站 · 展开全部实验](https://philipwang1128-droid.github.io/robotic-face-dynamics/?view=full)

Aikun Wang · Emory University　|　[中文说明文档](README.zh-CN.md) · [Methods](docs/methods.md) · [Proposed robot experiment](docs/protocol.md)

**If the commands stay the same, why might the chin still move?** In frames [219 and 220](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en#ch1), all five command values match. The measured chin edge differs by **0.343 pixels**. The difference could reflect ongoing motion, measurement noise, or both.

On 200 test frames from this recording, using the previous frame’s commands instead of the current ones reduced mean absolute error from **0.749 to 0.562 pixels**. The recording lacks independent command timestamps, so this improvement alone cannot tell us how many milliseconds the robot took to respond.

![Chin tracking in three recorded frames and the displacement over 20 samples](figures/recording.png)

*Images from [Hu et al., Dryad](https://doi.org/10.5061/dryad.j6q573nrc). The green strip marks where I measured the chin edge. The coordinate measures the position of that contour. It does not measure lip opening or actuator position.*

## Five questions to try in the lab

Chapter 1 uses a **public recording**. Chapters 2–5 use **simulations** so we can check an estimate against a known answer. Choose a language above to start. Stay in the same tab as you move between chapters to keep your settings.

1. [**What can the commands predict?**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full#ch1) Compare frames 219 and 220. Change the C7 weights by setting the slider to 2. One prediction stays fixed and the other shifts by 0.1564 pixels.
2. [**What makes motion look late?**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full#ch2) At 2 Hz, two systems both appear 60 ms late. Compare their amplitudes, then load the joint fit to ten frequencies.
3. [**How much does each past frame matter?**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full#ch3) Watch the timing settings from chapter 2 change the weights. On a separate benchmark, compare least squares, ridge regression and truncated SVD. Try a less predictable input.
4. [**Does one gesture change the next?**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full#ch4) Set β to zero. Subtract the response to the first pulse alone. The interaction vanishes even while the first motion is still fading.
5. [**What can a neural network add?**](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en&view=full#ch5) Compare a physical model with polynomial and neural corrections on new trajectories. Bring the estimated weights from chapter 3 into a separate test on the same 1,108 frames.

[Explore all six figures](https://philipwang1128-droid.github.io/robotic-face-dynamics/?lang=en#figures) · [How the chapters share data](docs/explorer.md)

**Offline.** Download and unzip the project, open the top-level `index.html` in a browser and select **EN**. GitHub’s file view shows the HTML source.

## What the recording supports

I used five distinct command channels and a ridge penalty of 1 for each model. For each test block, I trained on earlier frames and skipped ten frames before scoring the next 40. The metric is mean absolute error in pixels. Lower values indicate better predictions.

| Model input | 120–159 | 160–199 | 200–239 | 240–279 | 280–319 | All 200 |
|---|---:|---:|---:|---:|---:|---:|
| Current | 0.766 | 0.988 | 0.924 | 0.617 | 0.448 | 0.749 |
| Previous | 0.666 | 0.629 | 0.652 | 0.475 | **0.387** | 0.562 |
| Current and two prior | **0.575** | **0.577** | **0.639** | **0.410** | 0.524 | **0.545** |

The previous command outperformed the current command in all five blocks, reducing pooled error by **25.0%**. The three-sample model improved a further 2.9% overall, yet increased error by 0.137 pixels in the last block. At a penalty of 0.1, both history models rounded to 0.557 pixels. Percentages use [unrounded values](results/pilot_mae.csv).

![Mean absolute errors by test block and sensitivity to changing the weights](figures/blocks.png)

**Why the weights are ambiguous.** When a command follows a linear ramp, its second difference vanishes. Adding $(2,-4,2)$ to one channel’s three coefficients left **166 of 200** predictions unchanged. The remaining 34 samples still contain information. Useful predictions can coexist with weak evidence about how the response is distributed over time.

The five blocks belong to the same clip. The available files lack an independent command clock. A one-row shift cannot identify a physical delay in milliseconds. [Data provenance](data/README.md) · [Seven-model comparison](results/model_scores.csv) · [Per-frame predictions](results/predictions.csv) · [Three-frame coefficients](results/chin_coefficients.csv)

## What controlled simulations add

These are separate synthetic systems with known parameters. Their time constants and errors do not describe the recorded robot.

| Question | Result in the reference run | Inspect |
|---|---|---|
| Can a sweep separate relaxation from delay? | The fit recovered 61.29 ms and 8.63 ms from a system with 59.68 ms and 8.79 ms. | [Figure](figures/sweep.png) · [Code](face_dynamics/sweep.py) |
| Can we recover a 24-sample kernel? | With smooth training inputs, ridge reduced relative kernel error from 66.2% to 11.7%. Broadband excitation reduced it to 1.2% even with ordinary least squares. | [Figure](figures/kernel.png) · [Code](face_dynamics/inverse.py) |
| Does a neural correction outperform a cubic? | Test RMSE was 0.00992 for the network and 0.00990 for the cubic. The generator includes a cubic term and noise with SD 0.010. | [Figure](figures/residual.png) · [Code](face_dynamics/residual.py) |

## The next experiment

In my soft-matter experiments, I subtract the local flow to see how a droplet moves relative to its neighbors. Here I would subtract the motion left over from pulse A to ask whether the response to pulse B changes. Four trials measure A followed by B, A alone, B alone and rest.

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
