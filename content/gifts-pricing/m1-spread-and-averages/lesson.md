## The question

A model sold 4 times last week at a typical price of 20 Gram. Another sold 100 times, also at 20. Do you trust both "20"s equally? Obviously not. This skill makes "how much less" exact, because the answer drives every interval and every shrinkage weight later.

## Expectation and variance, in one paragraph each

**Expectation** $E[X]$ is the long-run average of a random quantity: the probability-weighted sum of its values. It's linear: $E[aX + bY] = aE[X] + bE[Y]$, always, even when $X$ and $Y$ are related.

**Variance** $\text{Var}(X) = E[(X - E[X])^2]$ is the average squared distance from the mean. Its square root, the **standard deviation** $\sigma$, is in the same units as $X$. For independent $X, Y$: $\text{Var}(X + Y) = \text{Var}(X) + \text{Var}(Y)$. Variances add; standard deviations don't.

## The average of $n$ sales

Let $y_1, \dots, y_n$ be independent log-prices, each with mean $\mu$ and sd $\sigma$. Their average $\bar y$:

$$E[\bar y] = \mu, \qquad \text{Var}(\bar y) = \frac{1}{n^2} \cdot n\sigma^2 = \frac{\sigma^2}{n}, \qquad \text{sd}(\bar y) = \frac{\sigma}{\sqrt n}.$$

That last quantity is the **standard error** (SE). Two consequences:

- **Law of large numbers:** as $n$ grows, $\bar y$ closes in on $\mu$.
- **The √n rule:** to halve the error you need **4×** the data. Going from 4 to 16 sales halves it; from 100 to 400 halves it again. Diminishing returns are built in.

**Central limit theorem:** whatever the shape of individual sales, $\bar y$ is approximately normal for moderate $n$. That's why "estimate ± 2 SE" works so often.

## Worked example

Log-prices in a collection have $\sigma = 0.4$.

- Model A, 4 sales: SE $= 0.4/\sqrt 4 = 0.20$. Its average could easily be 20% off the truth.
- Model B, 100 sales: SE $= 0.4/10 = 0.04$. About 4% off.

So "A averages 25% above B" is well within A's noise. You can't tell yet whether A is special.

## Covariance: why Gram matters

$\text{Cov}(X, Y) = E[(X - E X)(Y - E Y)]$: positive if they move together. For any two quantities,

$$\text{Var}(X + Y) = \text{Var}(X) + \text{Var}(Y) + 2\,\text{Cov}(X, Y).$$

Your dollar return ≈ (gift return in Gram) + (Gram/USD return). If gift prices in Gram and Gram/USD move together (hype lifts both), the covariance term makes your dollar risk **bigger** than either alone.

## How is this useful?

The $\sigma/\sqrt n$ rule is the engine of Module 4: a backdrop with 3 sales has an SE of $0.25/\sqrt 3 \approx 0.14$, which is as big as most real premiums, so you can't price it on its own sales. You'll blend it with what other backdrops do, weighted by exactly this quantity.
