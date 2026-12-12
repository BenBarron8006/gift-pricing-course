## Back to the next sale

Module 2's prediction interval had two parts: uncertainty about the item's true price ($s^2/n$) plus sale-to-sale noise ($s^2$). The **posterior predictive** has the same two parts, with the first part now coming from the posterior:

$$\text{Var}(y_{new}) = \underbrace{V_j}_{\text{posterior variance of } \theta_j} + \underbrace{\sigma^2}_{\text{noise}}, \qquad V_j = \Big(\frac{1}{\tau^2} + \frac{n_j}{\sigma^2}\Big)^{-1}.$$

A 90% posterior predictive interval for the next sale's residual is $\hat\theta_j \pm 1.645\sqrt{V_j + \sigma^2}$ (normal approximation; with samples, take the 5th–95th percentiles of $\theta_j + \sigma Z$ draws).

## What it does for a zero- or two-sale item

- **No pooling** has nothing to say about a zero-sale backdrop, and for a two-sale one it centers the interval on two noisy numbers.
- **Posterior predictive** centers on the pooled estimate, and widens the interval by $V_j$, which is at most $\tau^2$ (zero sales) and shrinks as sales accumulate.

So a thin item gets an interval that's **centered sensibly and as wide as it should be**. That's the property the capstone gate tests: 90% intervals covering 85–95% of real sales.

## Worked example

$\sigma = 0.25$, $\tau = 0.2$, a backdrop with 2 sales averaging +0.30 above the collection (μ = 0).

- $B = 2/(2 + 1.5625) = 0.56$; $\hat\theta = 0.168$.
- $V = (25 + 32)^{-1} = 0.0175$.
- 90% PPI half-width: $1.645\sqrt{0.0175 + 0.0625} = 0.465$.
- Residual interval: $0.168 \pm 0.465$, i.e. **−0.30 to +0.63**. On an item whose other attributes put it at 20 Gram: $20e^{-0.30}$ to $20e^{0.63}$ = **14.9 to 37.7 Gram**.

## Plugging this into the flagger

In 3.5, the flag was "below $\hat y - q$". With the multilevel model, use the item's own posterior predictive lower edge instead: thin items get a wider interval, so they need a bigger discount to be flagged. That **cuts false flags on exactly the items where the model knows least**, which are the flags most likely to be adverse selection.

## How is this useful?

This is Module 4's milestone in miniature: compare the multilevel model with Module 3's on combinations with fewer than 5 sales. The lab does it on the sample market; your repo does it with PyMC on your data.
