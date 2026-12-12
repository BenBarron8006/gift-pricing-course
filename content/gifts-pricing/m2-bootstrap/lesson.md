## The problem it solves

You can write down the standard error of a mean ($s/\sqrt n$). What about the standard error of a **median**, or of "the 25th percentile", or of a regression's prediction? Often there's no tidy formula. The bootstrap gets one by simulation.

## The recipe

1. You have $n$ sales.
2. Draw $n$ of them **with replacement** (some appear twice, some not at all). That's one bootstrap sample.
3. Compute your statistic (say the median) on it.
4. Repeat 5,000 times. The spread of those 5,000 medians estimates **how much your median would wobble** if you could redo the week with fresh sales.
5. The 5th and 95th percentiles of the 5,000 give a 90% **confidence interval for the median**.

The logic: you can't resample the real market, so you treat your sample as a stand-in for it.

## What it estimates

The bootstrap estimates the **sampling variability of a statistic**. So it gives a **CI** (how uncertain is the typical price?), not a PI (where will the next sale land?). Mixing them up is exactly the CI/PI confusion from skill 2.1 in a new costume.

## What it can't do

Every bootstrap sample is made of prices you already observed. So **no bootstrap value can fall below your smallest sale or above your largest**. With 15 sales, the true chance of a sale below your minimum is about $1/16 \approx 6\%$ (skill 2.3), but the bootstrap acts as if it's zero. For small $n$ it understates tail risk, which is the risk that costs you money.

**Worked example.** Fifteen sales; the cheapest was 95 Gram. A bootstrap "90% interval for the price" built from resampled single prices would never go below 95. But the rank argument says about 1 in 16 next sales will.

## How is this useful?

Use the bootstrap for **uncertainty about an estimate** you can't do on paper: a median, a backtest's Sharpe ratio (Module 8), a model's premium. Don't use it as a prediction interval, and don't trust it in the tails with small $n$.
