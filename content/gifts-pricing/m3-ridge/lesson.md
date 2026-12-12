## The thin-combination problem

Maybe a particular model *on* a particular backdrop is worth more than the two premiums added up (they "go together"). To capture that you'd add a dummy per **combination**. But Lantern Cat alone has about 830 model × backdrop combos in the sample, and most have one or two sales. Least squares gives each combo whatever value best fits its one or two sales, which is mostly noise. You saw it in 3.3: more columns, worse error.

## Ridge: a price on big coefficients

Ridge regression minimizes

$$\sum_i (y_i - \hat y_i)^2 + \lambda \sum_j \beta_j^2.$$

The first term wants to fit the data. The second charges for every coefficient that isn't zero. $\lambda$ sets the exchange rate.

What that does to a single dummy with $n_j$ sales and average residual $\bar r_j$ (ignoring the other columns):

$$\hat\beta_j = \frac{n_j}{n_j + \lambda}\,\bar r_j.$$

- A combo with **300 sales** and $\lambda = 3$: weight $300/303 \approx 0.99$. Barely shrunk.
- A combo with **2 sales**: weight $2/5 = 0.4$. Pulled most of the way to zero, i.e. to "just the sum of its model and backdrop premiums".

That's exactly the right instinct: trust a coefficient in proportion to the data behind it. Keep this formula in mind: Module 4 derives the *same* weight from Bayesian reasoning, and tells you what $\lambda$ should be.

## Lasso

Lasso uses $\lambda \sum_j |\beta_j|$ instead. The corner of $|\beta|$ at zero means it sets many coefficients **exactly** to 0: automatic feature selection. Useful when you think only a few combos really matter. Ridge is the better default when many matter a little.

## Choosing λ

By time-split validation (3.3): fit on an early window for a grid of $\lambda$ values, score on the next window, pick the best, then refit on everything before your real test period. Never pick $\lambda$ on the test set: that's a small version of Module 8's multiple-testing problem.

**Scale matters.** The penalty treats all coefficients alike, so features must be on comparable scales. Dummies (0/1) already are. If you add a numeric feature like log-rarity, standardize it first.

## How is this useful?

Ridge lets you include every attribute and combination you can think of without the thin ones wrecking your prices. That's the difference between a model that's fine on popular items and one you can use on the long tail, where the mispricings are.
