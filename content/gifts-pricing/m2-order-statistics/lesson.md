## An interval with no shape assumption

The log-normal interval trusts a bell curve. Here's an interval that trusts only one thing: that the next sale is **like the past ones**, no special position in the sequence. Statisticians call that **exchangeable**.

## The rank argument

You have $n$ past sales and one new one. Line up all $n + 1$ prices from smallest to largest. If they're exchangeable, the new sale is **equally likely to land in any of the $n + 1$ positions**. Nothing about it makes it likelier to be the cheapest or the priciest.

Let $P_{(k)}$ be the $k$-th smallest past sale. The new sale is at or below $P_{(k)}$ exactly when it ranks among the bottom $k$ of the $n + 1$:

$$P\big(P_{new} \le P_{(k)}\big) = \frac{k}{n + 1}.$$

(Assuming no exact ties.) That's it. No normal, no log, no parameters.

## Turning it into an interval

Use the $k$-th smallest and the $k$-th largest past sales, $[P_{(k)}, P_{(n+1-k)}]$. The new sale falls below with probability $\frac{k}{n+1}$ and above with the same probability, so

$$P\big(P_{(k)} \le P_{new} \le P_{(n+1-k)}\big) = \frac{n + 1 - 2k}{n + 1}.$$

**Worked example.** 19 past sales. With $k = 1$ (use the min and max): coverage $= 18/20 = 90\%$. So **the range of 19 sales is a 90% prediction interval for the 20th.** With 39 sales, $k = 2$ gives $36/40 = 90\%$.

## Limits

- **Can't go beyond what you've seen.** With $n = 9$, the widest possible interval (min to max) covers only $8/10 = 80\%$. For a 90% two-sided interval you need $n \ge 19$.
- **Exchangeability is the whole assumption.** If the market trends up, the new sale is likelier to rank high, and the guarantee is gone. Skill 2.5 deals with this.
- It's still an interval for "a sale from this group". To price one item you need groups of comparable items, which is where thin data bites (Module 4).

## How is this useful?

For a model with 20–60 sales, the order-statistic interval is a quick, assumption-light sanity check on any fancier model. If your regression says the next sale is "almost surely above 15" but 4 of the last 20 sales were below 15, believe the ranks.
