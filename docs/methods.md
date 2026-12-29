# From a one-frame offset to a test of memory

[Overview](../README.md) · [Reproduce](reproduction.md) · [Experiment design](protocol.md)

## 1. What can one public clip tell us?

### Measure before fitting

[Source code](../face_dynamics/pilot.py) averages the RGB channels, then averages columns 44 through 60 at each row. From row 92 downward it finds the strongest brightness drop. If its index in the cropped gradient is $j$ and the preceding, peak and following drops are $a,b,c$, the vertical coordinate is

$$
y=92.5+j+\frac{a-c}{2(a-2b+c)}.
$$

The half pixel places a difference between neighboring rows at their midpoint. The last term fits the vertex of a local parabola. Subpixel interpolation does not guarantee subpixel accuracy. The code repeats the estimate three columns to the left and right. A separate target counts pixels below intensity 50 in columns 25–112 and rows 20–70. That target has units of pixel count, unlike the three coordinates.

### Predict using commands alone

Each model predicts the image metric at row $t$. The current model uses $u_t$, the previous model $u_{t-1}$, and the three-sample model concatenates $u_t,u_{t-1},u_{t-2}$. The command vectors have five entries. No lagged target is a feature.

For a test start $s$ in 120, 160, 200, 240 and 280, train on rows 8 through $s-11$, leave ten rows unused for fitting, then score $s$ through $s+39$. Center each target and standardize each feature with training statistics. With standardized features $Z$, solve

$$
\widehat B=\arg\min_B \|Y-\bar Y-ZB\|_F^2+\lambda\|B\|_F^2.
$$

The intercept is unpenalized. The loss uses a sum of squares. The main comparison fixes $\lambda=1$. Nine penalties reveal sensitivity. They are not selected on the test results. MAE is the average absolute difference between the measured and predicted coordinates. Pooled MAE gives equal weight to all test frames.

The three additional filter families use rolling inner validation. At inner origins 70, 90, …, $s-30$, fit with the same ten-row gap and score 20 rows. Select the smallest average validation MAE per target. Refit before the outer block. The last inner validation row is $s-11$. Filters may use intervening commands, never intervening labels.

| Feature family | Definition |
|---|---|
| Fractional offset | Interpolate two neighboring command rows at offsets 0 to 3 samples in steps of 0.1. |
| One pole | $z_t=(1-\rho)u_t+\rho z_{t-1}$, initialized at $u_0$. Scan 0 to 0.9 in steps of 0.05. |
| Delay plus one pole | Apply offsets 0, 1, 2 or 3 to each filtered signal. Each candidate uses the same pole across channels. |

### Why predictions can agree when coefficients differ

Take the column C7. The [coefficients](../results/chin_coefficients.csv) on the current and prior commands for the block starting at frame 200 are approximately $(-2.117,-3.161,-4.574)$ in raw units at penalty 1. These are regression slopes, not fractions of a physical response. After undoing standardization, fix the intercept and add $(a,-2a,a)$.

$$
\Delta\widehat y_t=a(u_t-2u_{t-1}+u_{t-2}).
$$

For any affine ramp the right side is zero. At $a=2$, the prediction change is below $10^{-10}$ pixels in 166 of the 200 test frames. This is one specific sensitivity direction. It does not imply that all coefficients are unknowable. The [frame table](../results/predictions.csv) makes the remaining 34 samples inspectable.

## 2. Separate relaxation from pure delay in simulation

![Frequency response and residuals](../figures/sweep.png)

For a pole with time constant $\tau$ and pure delay $T_d$, the transfer function, magnitude and positive lag are

$$
H(i\omega)=\frac{Ke^{-i\omega T_d}}{1+i\omega\tau},\qquad
M=\frac{K}{\sqrt{1+(\omega\tau)^2}},\qquad
\phi=\arctan(\omega\tau)+\omega T_d.
$$

A delay adds phase without changing magnitude. At low frequencies the phase is approximately $\omega(\tau+T_d)$, so phase alone can confuse the two times. At 2 Hz the synthetic system has gain ratio 0.8 and apparent delay 60 ms. Its actual pure delay is 8.79 ms.

[Sweep code](../face_dynamics/sweep.py) uses ten frequencies from 0.25 to 10 Hz with independent Gaussian errors of 0.02 in magnitude and 2 degrees in lag. With the phase unwrapped and converted to radians, twice the negative log likelihood up to constants is

$$
L=\sum_i \left(\frac{M_i-M(\omega_i)}{\sigma_M}\right)^2+
\sum_i\left(\frac{\phi_i-\phi(\omega_i)}{\sigma_\phi}\right)^2 .
$$

A nonnegative least-squares fit gives $K=0.99949$, $\tau=61.29$ ms and $T_d=8.63$ ms. At fixed $\tau$, gain and delay can be fit separately. The [profile](../results/profile.csv) crosses the approximate 95% one-parameter threshold $\Delta L=3.84$ at 58.16 and 64.54 ms. This interval assumes the specified Gaussian noise and correct model.

**Failure tests.** A second simulated sweep adds a 30 ms pole. Fitting a single pole shifts the apparent pure delay to 26.19 ms. Standardized RMSE on nine new frequencies is 1.847 for one pole and 1.118 for two. A separate 2 Hz sinusoid example preserves the fundamental while adding a third harmonic. The fitted $R^2$ still exceeds 0.997 in both cases, yet [residual amplitude at 6 Hz](../results/harmonics.csv) rises from 0.00090 to 0.02059. A hardware test would also have to check for harmonics in the input.

## 3. From a continuous kernel to identifiable frame weights

![OLS, ridge, the true kernel and the singular spectrum](../figures/kernel.png)

For a unit-gain delayed exponential impulse response, integrate over each held command. The simulation reads the output at the end of each 1/60 s interval, with the most recent command first. Define $r_k=\max(k\Delta t-T_d,0)$. Then

$$
w_k=e^{-r_k/\tau}-e^{-r_{k+1}/\tau}.
$$

The first three weights are 0.12361, 0.21353 and 0.16151. The newest term is relatively small because the delay consumes part of its interval. The mass remaining beyond $p$ terms is $e^{-r_p/\tau}$. Choose $p$ so $p\Delta t \geq T_d+\tau\log(1/\epsilon)$ for omitted mass at most $\epsilon$. Here the 24-term kernel retains more than 99.8% without renormalization.

For $X=U\Sigma V^\top$, noise along the left singular vector $u_j$ enters ordinary least squares with a multiplier of $1/s_j$. Ridge uses $s_j/(s_j^2+\lambda)$ instead. Truncated SVD sets the inverse multiplier to zero after a selected rank. Curvature regularization penalizes squared second differences of weights and uses augmented least squares.

[Kernel recovery](../face_dynamics/inverse.py) uses 600 samples per trajectory, input smoothing poles 0.8 for training, 0.4 for validation and 0 for broadband testing. The observation noise SD is 0.02. The broadband training control uses the same random source and measurement noise as smooth training. Independent validation selects ridge penalty 1, rank 10 and curvature penalty 0.56234. The [test table](../results/inverse_scores.csv) separates response error from relative kernel error. Only a simulation provides the true weights.

## 4. When should a network learn the residual?

![A structured second-order Volterra kernel and residual predictions](../figures/residual.png)

Let $U$ contain the 24 most recent commands, $x=w^\top U$ and $d=u_t-x$. The network study freezes the **known** linear response and generates $y=x+0.5xd-0.2x^3+\epsilon$, with independent Gaussian noise of SD 0.010. With $e_0$ selecting the current command, the quadratic part is a structured Volterra term

$$
0.5xd=U^\top Q U,\qquad Q=\frac{we_0^\top+e_0w^\top-2ww^\top}{4}.
$$

Both off-diagonal entries contribute to a cross term. The code checks this identity on arbitrary input windows. It never tries to fit every entry of an unrestricted third-order tensor.

[Residual learning](../face_dynamics/residual.py) uses independent multisines with randomized frequencies and phases. Ten training, three validation and four test trajectories each contribute 300 usable frames. Windows never straddle trials. Train on $y-x$ with features $(x,d)$. Polynomial models include every nonconstant monomial up to their stated degree. The small network uses

$$
g(z)=\sum_j a_j[\tanh(W_jz+b_j)-\tanh(b_j)].
$$

This anchor makes $g(0)=0$. L-BFGS-B uses the analytic gradient of half the residual sum of squares plus half the L2 penalty. Validation selects width 4 or 8 and penalty 0.0001, 0.003 or 0.03. The cubic model already contains the known generating law. Near-equal test errors give little reason to prefer a network in this example. The cubic in this study uses two features. The proposed static baseline on hardware uses $x$ alone.

**Scope.** The fitted multisine parameters, known kernel and nonlinear simulation are controlled examples. None was estimated as a material property of the public robot. The simulations and original clip are evaluated separately.
