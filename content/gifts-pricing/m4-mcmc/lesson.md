## Why sample?

Grids work for one or two parameters. A real gift model has a premium for every model, backdrop and symbol plus a τ for each group: hundreds of parameters. A grid with 100 points per parameter would need $100^{300}$ cells. Instead, **draw samples** from the posterior and summarize them: the mean of the draws estimates the posterior mean, their 5th–95th percentiles give a 90% credible interval, and so on.

## Metropolis, the whole algorithm

You need only a function that returns $\log(\text{prior} \times \text{likelihood})$ at any point, up to a constant.

1. Start somewhere, $x$.
2. Propose a nearby point $x' = x + \text{step} \cdot Z$, with $Z$ standard normal.
3. Accept it with probability $\min\big(1, \frac{p(x')}{p(x)}\big)$, i.e. if $\log u < \log p(x') - \log p(x)$ for $u \sim U(0,1)$. Otherwise stay at $x$ (and record $x$ again).
4. Repeat thousands of times. Throw away the first part ("burn-in").

Uphill moves are always accepted; downhill moves sometimes. That's enough to make the chain spend time in each region in proportion to its posterior probability.

**Tuning:** too small a step and the chain crawls (acceptance near 100%, but it barely moves); too big and almost everything is rejected. For one parameter, aim for roughly 40–50% acceptance.

## Sampling τ instead of plugging it in

Empirical Bayes (4.3) used the single best $\hat\tau$. Full Bayes gives τ a prior, say half-normal with scale 0.5 ("premiums differing by more than about ±100% would surprise me"), and samples it using the marginal likelihood from 4.3. Sample $\log\tau$, not $\tau$, so the chain can't step below zero (that adds a Jacobian term, $+\log\tau$, to the log density).

Then for each draw of τ, draw each backdrop's premium from its conditional posterior, the normal from 4.1:

$$\theta_j \mid \tau \sim N\Big(\mu + B_j(\bar r_j - \mu),\; B_j \frac{\sigma^2}{n_j}\Big), \qquad B_j = \frac{n_j}{n_j + \sigma^2/\tau^2}.$$

The result: premiums whose uncertainty includes the uncertainty about τ, which matters most for the thinnest backdrops.

## In your own repo: PyMC

PyMC doesn't run in the browser. For the milestone, install it locally (`pip install pymc`) and write the model directly: priors for μ, τ and σ, `theta = pm.Normal("theta", mu, tau, shape=J)`, likelihood for each sale. PyMC uses **NUTS**, a far more efficient sampler than Metropolis, and reports diagnostics: **R-hat** should be below 1.01 and **effective sample size** in the hundreds or more. This lab is so you know what's under the hood.

## How is this useful?

Sampling turns "a price" into "a distribution of prices", which is exactly what the prediction intervals and the backtest need.
