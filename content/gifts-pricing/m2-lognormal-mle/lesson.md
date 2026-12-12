## The idea

You've been computing $\bar y$ and $s$ because they "seem right". **Maximum likelihood** says why: pick the parameters under which the data you actually saw were most probable. It's the general recipe you'll reuse for any model, including ones with no obvious formula.

## Likelihood, concretely

Of 10 listings you posted at model price, 7 sold within 24 hours. If each sells with probability $p$, independently, the probability of exactly this pattern is

$$L(p) = p^7 (1-p)^3.$$

That's the **likelihood**: same formula as a probability, but read as a function of $p$ with the data fixed. Try values: $L(0.5) = 0.00098$, $L(0.7) = 0.00222$, $L(0.9) = 0.00048$. It peaks at $p = 0.7$, the observed share. That's the **MLE**.

In practice you maximize the **log-likelihood** $\ell = \log L$ (products become sums; same maximizer):

$$\ell(p) = 7 \log p + 3 \log(1-p), \qquad \ell'(p) = \frac7p - \frac3{1-p} = 0 \;\Rightarrow\; \hat p = 0.7.$$

## The log-normal model

Model log-prices as $y_i \sim N(\mu, \sigma^2)$. The log-likelihood is

$$\ell(\mu, \sigma) = -n\log\sigma - \frac{1}{2\sigma^2}\sum_i (y_i - \mu)^2 + \text{const}.$$

Setting derivatives to zero gives

$$\hat\mu = \bar y, \qquad \hat\sigma^2 = \frac1n \sum_i (y_i - \bar y)^2.$$

Note the $\frac1n$: the MLE of the variance divides by $n$, not $n-1$. It's slightly too small for small $n$; the $n - 1$ version (`ddof=1`) fixes that bias. With 200 sales it doesn't matter; with 6 it does.

## The log-normal prediction interval

Plug in and transform back: the 90% interval for the next price is

$$\big[\,e^{\hat\mu - 1.645\,\hat\sigma\sqrt{1+1/n}},\; e^{\hat\mu + 1.645\,\hat\sigma\sqrt{1+1/n}}\,\big].$$

It's the PI from skill 2.1, exponentiated. It's **only as good as the normal assumption on logs**. If log-prices have fat tails (grails), it'll be too narrow at the top. Skills 2.3 and 2.5 build intervals that don't assume a shape.

## How is this useful?

When you meet a model with no textbook formula (Module 6's time-to-sell, Module 4's multilevel model), the recipe is the same: write down the probability of your data as a function of the parameters, then maximize it, or (Module 4) turn it into a posterior.
