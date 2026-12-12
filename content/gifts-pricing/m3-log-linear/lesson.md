## From "the collection's price" to "this item's price"

Module 2 priced "a random sale from the collection", which is why its intervals were so wide (16 to 90 Gram for Ice Comet). Most of that spread isn't noise. It's that a rare model sells for several times a common one. **Regression** explains as much of the spread as possible with the item's attributes, and leaves a much smaller residual.

## The model

Start with one feature: how rare the model is. Let $y = \log(\text{price})$ and $x = \log(\text{model rarity in ‰})$:

$$y = \beta_0 + \beta_1 x + \varepsilon.$$

**Least squares** picks $\beta_0, \beta_1$ to minimize $\sum (y_i - \beta_0 - \beta_1 x_i)^2$. In matrix form, with a column of 1s and a column of $x$ in $X$: $\hat\beta = (X^\top X)^{-1} X^\top y$. You'll use `np.linalg.lstsq`, which solves the same problem stably.

## Reading coefficients on the log scale

Because $y$ is a log, coefficients are **multiplicative** effects.

- **A dummy (0/1) feature** with coefficient $b$: items with it are $e^{b} - 1$ more expensive. $b = 0.30$ → **+35%**, not +30%.
- **A log feature** like $x = \log(\text{rarity})$: $\beta_1$ is an **elasticity**. A 1% rarer model is $\approx -\beta_1$% pricier. For a bigger change, compute it exactly: halving the rarity changes $x$ by $\log(1/2) = -0.693$, so the price changes by $e^{-0.693\beta_1} - 1$.

**Worked example.** $\hat\beta_1 = -0.40$. A model at 1‰ versus one at 2‰ (half as common): $e^{0.693 \times 0.40} - 1 = e^{0.277} - 1 = 32\%$ pricier.

## Residuals are the point

The residual $e_i = y_i - \hat y_i$ is "how far this sale was from what its attributes say". Two uses:

1. **Their spread** $\hat\sigma$ is the noise left after the model. Smaller than the collection's raw spread = the model is explaining something.
2. **A listing's residual** (its log-price minus the model's prediction) is your mispricing signal. Very negative = cheap for what it is. Skill 3.5 turns that into a trading flag.

## Correlation isn't the whole story

Rarer models *are* pricier, but some models are popular beyond what their rarity says (cute, meme-able) and some are rare and ugly. A rarity slope captures the average trend; skill 3.2 gives each model its own coefficient to capture taste.

## How is this useful?

A single "rarity elasticity" lets you price a model that has **never sold**: plug in its rarity. That's crude, but far better than nothing, and Module 4 uses it as the prior for thin models.
