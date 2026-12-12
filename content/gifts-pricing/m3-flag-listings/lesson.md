## Putting Modules 2 and 3 together

You now have a point price per item (the hedonic ridge model) and a way to wrap any point price in an honest interval (split conformal). A listing is a **candidate buy** when its price is below the **lower edge** of its 90% prediction interval: below what 95% of comparable sales would go for.

## The recipe, every day $d$

1. **Fit** the ridge model on recent sales, say days $d-16$ to $d-3$.
2. **Re-level.** The market drifts (3.3). Compute the model's median residual on the last 2 days, $\ell$, and add it to every prediction. This is a crude market index: "everything has been selling about $e^{\ell}$ off the model lately".
3. **Calibrate.** On those last 2 days, compute scores $|r_i - \ell|$ and take the conformal $q$ for 90%.
4. **Flag** each listing on day $d$ with $\log(\text{list price}) < \hat y + \ell - q$.

Fit, calibrate and flag on different days, and only on the past. That's walk-forward discipline, and Module 8 builds on exactly this loop.

## Then ask the uncomfortable question

Of the listings you flag, **how many were still there when you could have bought them?** Remember skill 1.1: truly underpriced listings get sniped. If your logger runs hourly and 85% of your flags sold within an hour of being listed, your realistic opportunity set is the other 15%.

This is **adverse selection** in its simplest form: the deals you can actually get are disproportionately the ones other traders passed on, and they may have passed for a reason (the item has a flaw your model doesn't see, or your model is off for that type).

## Worked example

On a day with $\hat y = \log 20$ for some item, $\ell = -0.10$ and $q = 0.45$:

- re-leveled prediction: $20 e^{-0.10} = 18.1$ Gram,
- lower edge: $20 e^{-0.10 - 0.45} = 11.5$ Gram.

A listing at 11 is flagged. A listing at 13 is cheap-ish but within normal noise: not flagged.

## How is this useful?

This is the core signal of the whole sprint. Module 4 improves the price for thin items, Module 8 tests whether trading the flags makes money after fees, delay and sniping. The milestone runs it on your data and records how many flags survived an hour.
