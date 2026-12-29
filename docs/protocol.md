# Proposed experiment on one lower-lip actuator

**Status: design only.** The plot below shows simulated signals. No experiment on a physical platform has been run for this study.

## Primary question

Does an earlier gesture change the incremental response to a second command after the motion left by the first has been subtracted? I would start with one accessible actuator and a repeatable lip landmark. Isolating a single motion makes the result interpretable before coupling additional motors.

![Four conditions and interaction under a simulated static nonlinear curve](../figures/pulses.png)

## Measurement and stimulus

Record the issued command $u$, actuator position $q$ if available, and camera exposure times on one clock. Measure vertical lip displacement $y$ relative to a rigid head reference. Record the starting posture and any tracking failures. Hold other motors fixed.

Use a small frequency sweep within the platform's operating range to estimate gain, relaxation and delay. Choose a short and long neutral gap on opposite sides of the measured settling time. The 30 ms and 180 ms gaps in the figure illustrate the principle only.

Use ten randomized blocks per gap in each of three sessions. Every block contains four trials, giving 240 planned trials, plus separate calibration and evaluation sequences. Return to a common resting state before each trial and align every trace to the scheduled start of B, including trials where B is absent.

| Trial | Prior movement | Probe | Response |
|---|---|---|---|
| Rest | None | None | $y_0$ |
| A | A | None | $y_A$ |
| B | None | B | $y_B$ |
| AB | A | B | $y_{AB}$ |

## Contrast and interpretation

$$
C(t)=[y_{AB}(t)-y_A(t)]-[y_B(t)-y_0(t)].
$$

The first bracket subtracts the lingering response to A. The second gives B from rest. A linear system with a common offset cancels under identical alignment and initial conditions, including one with several time constants.

The [simulator](../face_dynamics/pulses.py) uses 120 ms squared-sine pulses, 1 ms holds and a 60 ms first-order filter. The output is $y=x+\beta x^2$. The contrast reduces to $2\beta x_A x_B$. With $\beta=0.5$, peak interaction falls from 0.03490 to 0.00286 as the gap changes from 30 to 180 ms. A nonlinear static readout can therefore produce apparent history dependence. Friction, camera nonlinearities and residual state are other possibilities to investigate.

| Observation | Next check |
|---|---|
| Interaction within repeatability limits | Retain the simpler calibration if it predicts new sequences equally well. |
| A measurable interaction also appears in $q$ | Investigate the actuator path before interpreting lip motion. |
| Lip interaction with repeatable $q$ | Check landmark stability, geometry and a static output curve before considering material mechanisms. |
| No actuator readback | Restrict conclusions to the full command-to-image response. |

## Decision rule

Use session 1 to fit, session 2 to select models and both to fix the probe window and a repeatability band. Estimate that band from the distribution of matched contrasts of identical repeats, processed using the same window and averaging as the primary statistic. Freeze preprocessing and exclusions before session 3.

For each short-gap block in session 3, average $C(t)$ over the prespecified window. Resample complete blocks within the gap to form a 95% interval on the mean. Compare that interval to the repeatability band. Report the long-gap contrast separately, all ten block values and any excluded trials. This small design gives an exploratory estimate within one held-out session. More sessions would be needed for a population claim.

Evaluate pure delay, first-order dynamics and a static cubic of the filtered command. If residuals still depend on history, compare a quadratic term $x(u-x)$ and a small residual network. Score opening and closing sequences unseen during fitting. Keep the simpler model unless its competitor improves MAE beyond repeat variation.

[Paired-pulse methodology](https://doi.org/10.1016/j.mbs.2009.11.010) · [Further references](references.md) · [Project overview](../README.md)
