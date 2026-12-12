## Where does the prior come from?

In 4.1 the prior $N(0, 0.2^2)$ was asserted. For gifts you don't have to guess: you have **40 other backdrops** in the same collection. How spread out their premiums are *is* the prior for a new one. Learning the prior from the group is what makes a model **multilevel** (or hierarchical).

## Three ways to price backdrop $j$

| | Estimate | Problem |
|---|---|---|
| **No pooling** | its own average residual $\bar r_j$ | wild for thin backdrops |
| **Complete pooling** | the collection average $\mu$ for every backdrop | ignores real differences |
| **Partial pooling** | $\mu + B_j(\bar r_j - \mu)$ | — |

with the **shrinkage weight**

$$B_j = \frac{n_j}{n_j + \sigma^2/\tau^2}.$$

- $\sigma$: how much single sales scatter around their backdrop's true premium.
- $\tau$: how much true premiums differ between backdrops.
- $n_j$: this backdrop's number of sales.

## Two backdrops, 3 sales and 300

With $\sigma = 0.25$ and $\tau = 0.2$, the prior is worth $\sigma^2/\tau^2 = 1.56$ pseudo-sales.

- **300 sales:** $B = 300/301.6 = 0.995$. We believe its own average.
- **3 sales:** $B = 3/4.56 = 0.66$. We keep two-thirds of its distance from the average.
- **0 sales:** $B = 0$. Price it at the average (or at a rarity-based guess, see below).

As a thin backdrop gets more sales, its estimate slides smoothly from "the group" toward "itself". No thresholds, no arbitrary "need 10 sales" rules.

**How to explain it to anyone:** each backdrop's price is a weighted average of what *it* has sold for and what backdrops *in general* sell for. The more sales it has, the more its own record counts.

## Why it beats both extremes

For a thin backdrop, no-pooling error is mostly **variance** (σ²/n is large). Complete pooling error is all **bias** (its true premium minus μ). Partial pooling trades a little bias for a lot less variance, and the weight $B_j$ is the trade that minimizes expected squared error when the model is right. That's the same bias–variance trade ridge made in 3.4.

## A better center than the plain average

The prior mean doesn't have to be one number. Rare backdrops are pricier on average (3.1), so center each backdrop's prior on $a + b \log(\text{rarity}_j)$. Then a zero-sale backdrop gets a rarity-based price rather than the average. That's still partial pooling, now toward a regression line.

## How is this useful?

Most model × backdrop × symbol combinations have under 5 sales. Partial pooling gives every one of them a usable price and a usable uncertainty, which is where a better model than the bots' can come from.
