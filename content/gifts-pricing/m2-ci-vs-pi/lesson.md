## Two different questions

You have 40 past sales of a model. Two questions sound alike and aren't:

1. **"What does this model sell for on average?"** You want the *typical price*, a fixed but unknown number. A **confidence interval (CI)** answers this.
2. **"What will the *next* sale go for?"** You want one future random price. A **prediction interval (PI)** answers this.

You trade on question 2. A great-looking CI can still come with a big chance of a loss on the next flip (you saw this with keycaps: the CI said the deal was good, the PI showed about a 45% chance of losing after fees).

## The formulas (log scale, roughly normal)

With $n$ sales, mean log-price $\bar y$, sample sd $s$, and $z = 1.645$ for 90%:

$$\text{CI for the mean: } \bar y \pm z\,\frac{s}{\sqrt n} \qquad\qquad \text{PI for the next sale: } \bar y \pm z\, s\sqrt{1 + \tfrac1n}$$

Why the $1 + \frac1n$? The next sale $y_{new} = \mu + \text{noise}$. Your guess $\bar y$ misses $\mu$ by about $s/\sqrt n$ (the CI part), and the sale misses $\mu$ by about $s$ (the noise part). Independent errors add in variance: $s^2/n + s^2 = s^2(1 + 1/n)$.

(For small $n$, replace $z$ with a $t$ value: $t_{0.95, n-1}$. With $n = 10$ it's 1.83 instead of 1.645.)

## Worked example

40 sales, $\bar y = \log 20 = 2.996$, $s = 0.35$.

- CI half-width: $1.645 \times 0.35/\sqrt{40} = 0.091$. The typical price is in $20e^{\pm0.091}$ = **18.3 to 21.9** Gram.
- PI half-width: $1.645 \times 0.35 \times \sqrt{1.025} = 0.583$. The next sale is in $20e^{\pm0.583}$ = **11.2 to 35.8** Gram.

Same data, very different ranges. If you're buying at 17, the CI says "below typical!" and the PI says "a next sale under 17 isn't unusual at all".

## What happens as you get more data

- The CI width → 0 like $1/\sqrt n$. Infinite data pins down the average exactly.
- The PI width → $2 z s$, a **floor**. Even knowing the true average perfectly, single sales still scatter.

## How is this useful?

"Is this listing cheap?" is a PI question: is the price below what the next sale would plausibly be? Module 3 flags listings below the *lower edge of a PI*, never below a CI.
