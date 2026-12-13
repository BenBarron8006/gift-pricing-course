## The naive backtest

"Buy every flagged listing at its price, sell at model price." It assumes four things that are false:

1. **No fees.** You pay 2% of every sale (skill 1.4).
2. **You get every fill.** In fact, a listing you see at minute 40 of the hour may have sold at minute 3.
3. **You sell at the model price.** In fact you sell at whatever the next buyer pays, days later, after the market has moved.
4. **The deals you get are like the deals you flagged.** In fact, they're not.

## Fills: the delay model

If you look for deals with the hourly pricing logger, the time between a listing appearing and you seeing it is roughly uniform on 0–60 minutes. You get the fill only if the listing is still there: `sold_at − listed_at > your delay`. A 5-minute deal watcher (skill 1.1, Logger design) sees more of the deals, but you're still racing bots that watch in real time.

## Resale: sell into the real market

Model the resale as: hold $H$ days, then sell at a price drawn from what comparable items actually fetched on day $d + H$, relative to your model fitted on day $d$. That captures noise *and* market drift. Then take 2% off, and convert at the Gram/USD rate on day $d + H$ (dollar P&L, 1.4).

## Adverse selection: lemons

Some listings look cheap because they **are** worth less, for reasons the attributes don't show. Informed traders skip those, so they're still there when you arrive. The genuine bargains get sniped. So the slower you are, the larger the share of **lemons** in what you actually buy.

The sample market plants lemons on purpose (4% of listings, with a hidden −0.5 in log value), and the lab uses that to show what happens. Real data has no list of lemons, which is the scary part: **your backtest on real data can't see adverse selection**. Paper trading (8.4) is how you measure it, by recording what your actual buys resold for.

## How is this useful?

This is the difference between "the model finds 77% returns" and the number you'd actually get. The milestone backtest must include every item above, and the gap between naive and realistic is itself one of the most important numbers you'll produce.
