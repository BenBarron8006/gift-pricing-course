## A backtest is a simulation of your past self

The only honest question a backtest can answer is: **"If I had run exactly this code on each past day, using only what existed that day, what would have happened?"** Every number used for a decision on day $d$ must be computable at day $d$.

## Walk-forward

For each day $d$ in the test period:

1. Fit the model on data **before** $d$ (a rolling or expanding window).
2. Calibrate intervals on the most recent days before $d$.
3. Make day $d$'s decisions.
4. Record what happened *after* $d$: fills, resale, P&L.
5. Move to $d + 1$.

You've already built this loop in 3.5. A backtest adds steps 4 and 5.

## How the future sneaks in

Lookahead bias is rarely as blatant as "fit on everything". The common forms in this market:

- **Full-sample fitting.** Premiums or the market level estimated using days after $d$.
- **Full-sample settings.** Choosing λ, the flag threshold or the hold time by looking at the whole history, then "testing" on the same history.
- **Survivorship.** Building your item list from gifts that exist and trade *today*, which drops collections that died.
- **Outcome columns.** Using `sold_at` to decide what to buy (e.g. "only listings that sold within a day"). On day $d$ you don't know which ones will sell.
- **Timestamps.** Joining by date when the price you used was recorded later that day, after the listing you "bought".

A useful habit: for every input of a decision, write down the time it became known, and assert it's before the decision time.

## What leakage looks like in numbers

Leaked models have **smaller errors** and **bigger profits**, and live performance falls off a cliff on day one. If your backtest's error is better than your time-split CV error (3.3), suspect a leak before celebrating.

## How is this useful?

The milestone's backtest is only worth anything if it's walk-forward. Get this skeleton right once and every strategy variant you try later reuses it.
