## Start with a question

Seven sales of the same model last week, in Gram: **5, 6, 6, 7, 8, 9, 120**. What does this model "sell for"?

The mean is $161/7 = 23$. Six of the seven sales were 9 or less. The mean is a bad answer because one grail (a rare backdrop, a #7 mint) pulled it up. The **median** is 7, and it ignores how extreme the outlier is.

## Why prices are skewed

Prices can't go below 0 but can go very high, and premiums **multiply**: a rare backdrop adds +40%, a low mint adds +30% on top, so that item is worth $1.4 \times 1.3 = 1.82\times$ the base. Products of many factors make a right-skewed distribution.

Taking logs turns products into sums:

$$\log(1.4 \times 1.3 \times \text{base}) = \log 1.4 + \log 1.3 + \log \text{base}$$

and sums of many small effects tend to look **normal** (that's the central limit theorem, skill 1.3). So a good first model is: **log-price is roughly normal**, and price is **log-normal**.

## The facts you'll use all course

Let $y = \log(\text{price})$ with mean $\mu$ and standard deviation $\sigma$.

- **Differences in logs are percent changes.** $\log b - \log a = 0.10$ means $b$ is $e^{0.10} - 1 = 10.5\%$ above $a$. For small numbers, a log difference ≈ the percent change. Above about 0.2 the shortcut breaks: $0.5$ in logs is $+65\%$, not $+50\%$.
- **$e^{\mu}$ is the median price**, not the mean. (Exponentiating preserves order, so the middle of the logs maps to the middle of the prices.)
- **The mean price is $e^{\mu + \sigma^2/2}$.** The skew adds $\sigma^2/2$. With $\sigma = 0.5$, the mean is $e^{0.125} = 1.13\times$ the median.
- **Spread in logs is relative.** $\sigma = 0.3$ means a typical sale is about 30% off the median either way, whether the item costs 5 Gram or 500.

## Worked example

A collection has log-prices with $\mu = \log 12 = 2.485$ and $\sigma = 0.4$.

1. Median price: $e^{2.485} = 12$ Gram.
2. Mean price: $e^{2.485 + 0.08} = 12 \times e^{0.08} = 13.0$ Gram.
3. Middle 68% of sales (±1σ in logs): $12 e^{-0.4}$ to $12 e^{0.4}$, i.e. **8.0 to 17.9 Gram**. Not symmetric around 12: log-normal ranges stretch upward.

## How is this useful?

- Fit every price model on **log-price**. Errors then mean "percent off", which is what matters for a flip.
- When you report a typical price, use the median, or $e^{\mu}$.
- When you need expected *revenue* (a mean), remember the $+\sigma^2/2$. Forgetting it underestimates the mean; using $e^\mu$ where you need the median overestimates nothing but is easy to mislabel.
