## The one number that sets all the shrinkage

Partial pooling needs $\tau$, the spread of *true* backdrop premiums. You can't observe true premiums, only noisy averages $\bar r_j$. But the noisy averages carry enough information to estimate $\tau$.

## Why the raw averages are too spread out

Each observed average is truth plus noise: $\bar r_j = \theta_j + e_j$, with $\text{Var}(\theta_j) = \tau^2$ and $\text{Var}(e_j) = \sigma^2/n_j$. Independent, so variances add (1.3):

$$\text{Var}(\bar r_j) = \tau^2 + \frac{\sigma^2}{n_j}.$$

The spread you *see* in raw backdrop averages overstates the true spread, most of all when backdrops are thin. That's why a leaderboard of "best backdrops by average price" is always topped by backdrops with 2 sales.

## Method of moments (quick)

Subtract the noise part:

$$\hat\tau^2 = \text{Var}(\bar r_j) - \text{mean}\Big(\frac{\sigma^2}{n_j}\Big),$$

floored at 0. Crude but quick, and fine as a starting point.

## Maximum marginal likelihood (better)

Each $\bar r_j \sim N(\mu, \tau^2 + \sigma^2/n_j)$. That's a likelihood for $\tau$ (and $\mu$) with $\theta_j$ "integrated out":

$$\ell(\tau) = \sum_j \Big[ -\tfrac12 \log(\tau^2 + \sigma^2/n_j) - \frac{(\bar r_j - \mu)^2}{2(\tau^2 + \sigma^2/n_j)} \Big].$$

Maximize it over a grid of $\tau$, exactly like 2.2. Thin backdrops automatically count less, because their variance is dominated by noise. Plugging $\hat\tau$ into the pooling formula is called **empirical Bayes**.

## Estimating σ

Use the spread of sales **within** backdrops: pool the squared deviations of each sale from its own backdrop's average, divide by (number of sales − number of backdrops). Don't use the overall residual spread: that includes the between-backdrop spread $\tau$ you're trying to separate out.

## Ridge, again

With $\hat\tau$ and $\hat\sigma$ in hand, the matching ridge penalty is $\lambda = \hat\sigma^2/\hat\tau^2$. In 3.4 you found λ by trial and error on a validation window. Here the data choose it in one step.

## The weak spot

With only 30–40 backdrops in a collection, $\hat\tau$ itself is uncertain, and empirical Bayes plugs in one value as if it were known. If $\hat\tau$ comes out near 0, everything gets shrunk to the average, perhaps too much. Skill 4.4 fixes that by giving $\tau$ its own posterior.

## How is this useful?

$\tau$ answers a question traders care about directly: **do backdrops (or symbols, or models) matter much in this collection?** A small $\hat\tau$ for symbols says "don't pay up for symbols here".
