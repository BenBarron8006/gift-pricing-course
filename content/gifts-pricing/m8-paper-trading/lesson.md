## Why paper trade at all

A backtest, however careful, is a story told with hindsight about a market you modeled. Paper trading runs the **exact live system** forward in time: real listings, real timing, your real polling delay, fake money. It measures the two things no backtest can: **which listings you actually manage to see and act on**, and **what the items you'd have bought really resell for** (adverse selection, 8.2).

The sprint ends with paper trading switched on, and it keeps running through January. Four weeks of calendar time is the minimum.

## What to log, for every decision

- timestamp, listing id, attributes, list price;
- model prediction, interval lo/hi, whether it was flagged, and **why not** if not;
- for flagged ones: would-buy time, whether the listing was still available at that moment, the would-be fill price;
- for would-be holdings: the relist price you'd set, and the real sale price of comparable items when you'd have sold (or the actual price if the same item resold);
- Gram/USD at every buy and sell;
- the **strategy version** (so trial counts are exact).

And separately, for **every sale you observe**, the interval you had predicted for it beforehand. That's your coverage log.

## The gate (from the course doc)

Go live only if **all** of these pass:

1. 90% prediction intervals covered **85–95%** of real sales during the paper period.
2. Paper P&L is **positive** after fees and Gram/USD moves, and the **deflated Sharpe** clears luck (the best-of-N benchmark from 8.3, using every variant you tried).
3. At least **30 round trips**, so the result isn't a handful of lucky flips.
4. Worst **drawdown** stayed inside your Module 9 limit. (Until you do Module 9 in spring, use 20% of bankroll.)
5. You've checked the **tax treatment** and **Telegram's terms** for automated trading.

If a check fails, go back to the module that owns it. Don't move the threshold.

## Drawdown

Track equity = bankroll + cumulative P&L after each closed trade. **Drawdown** at any time is how far equity is below its running peak, as a fraction of that peak. The worst drawdown is the largest such fraction. It's the number that tells you whether you could have stomached the strategy.

## How is this useful?

The gate is a pre-commitment. You decide the rules now, while you're calm and have no money at stake, so that a lucky January can't talk you into skipping them.
