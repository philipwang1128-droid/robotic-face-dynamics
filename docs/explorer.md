# Five chapters, two sources of evidence

[中文版](../README.zh-CN.md) · [Methods](methods.md) · [Reproduction](reproduction.md)

The page uses relative paths and no external runtime libraries. Open `index.html` in the repository, or run `python -m face_dynamics` and open `build/explorer.html`. The portable copy embeds its data, figures, styles and scripts. Reading the paper or visiting the GitHub links requires a connection. The language button keeps the current numerical settings. Direct links accept `?lang=en#ch3` and `#ch1` through `#ch5`. Append `?view=full` to open all five advanced panels or use `#extra3` to open just the weight reconstruction experiment. The gallery links each figure back to its interactive counterpart.

The paired readout shows the two measured positions and the predictions side by side. At frames 219 and 220 it holds this pair fixed. In general it uses a frame and its predecessor, except at a test block boundary where it uses the next frame to stay within one fitted model. Small differences can reflect tracking noise as well as motion.

## What flows between chapters?

| Chapter | Input and live calculation | What stays fixed |
|---|---|---|
| 1. Recording | The selected frame updates the image, table, error and marker. Changing the C7 slopes selects the three-sample predictor and updates all 200 predictions. | Original fitted models and measured image coordinates. Going to a one-input model clears the perturbation. |
| 2. Timing | Adjustable gain, response time and pure delay change amplitude, phase, waveform and weighted loss. | Ten simulated observations. The joint fit loads the Python least-squares result. No timing parameter is estimated from the clip. |
| 3. Memory | The first plot integrates the current chapter 2 response at 60 Hz. Both response-time sliders change the same state. A second plot estimates 24 weights from fixed synthetic data. | The second plot keeps its own ground truth, so all estimators face the same problem. |
| 4. Pulses | Gap and readout nonlinearity control the four-condition contrast. A shared cursor displays both subtractions at the selected time. Choose either 60 ms or the live chapter 2 response time. | Unit gain and zero delay for this simulation. The dashed reference uses 60 ms, 30 ms gap and β = 0.5. |
| 5. Residuals | Scaling a learned correction changes trajectory predictions, residuals and pooled test RMSE. The optional transfer check uses the selected chapter 3 estimate. | Training, model selection and the reference table. The generating law differs from chapter 4. |

This separation prevents a user adjustment to a simulation from being mistaken for new evidence about the physical robot. An exact zero response time uses a pure delayed hold. At a hold boundary the value just before the boundary is read. The pulse simulator always reads before applying the next 1 ms input.

## Extra check with an estimated kernel

Recover each held-out command as `u = x + d` using the stored features, without using an observation as input. Within each trial, evaluate a 24-command window with either the chosen estimate or the known weights. The first 23 samples lack complete input history in the exported table. Removing them independently leaves 277 samples per trial. Both variants use these same 1,108 points.

The bar chart compares all five corrections on 1,200 samples in the benchmark. In the transfer check it compares two linear estimates and their network corrections on 1,108 samples. Each chart uses one shared horizontal scale starting at zero.\n\nThe network stays frozen. Recompute its two inputs as the new linear state and the current command minus that state. Apply the stored eight-unit network and include the chosen fraction of the correction. No coefficients are optimized on the held-out data. The transfer check compares physics and the residual network only. Archived polynomial predictions are available in the 1,200-frame reference study. Avoid tuning controls against these test errors to claim a model improvement.

## Maintaining the site

- [export.py](../face_dynamics/export.py) packs the recording, C7 slopes, numerical tables and right singular modes into two small scripts. Each saved SVD mode already includes its least-squares coefficient. Multiplying by the ridge retention factor or truncating the sum reconstructs that estimator. The cover plots intensity samples of image 220 with display-only clipping. It never feeds the measurements.
- [interaction.js](../interaction.js) contains the math. [opening.js](../lab/opening.js) and [chapters.js](../lab/chapters.js) hold the bilingual narrative. [app.js](../lab/app.js) connects controls to [charts.js](../lab/charts.js).
- A full regeneration uses the new tables and figures. A pilot-only run regenerates the recording and first two figures and uses the shipped reference studies for the remaining chapters.
- Run `node tests/check_explorer.cjs build` after a complete Python run. It checks both the shipped and regenerated tables. The original publication tag stays at `v1.0.0`.
