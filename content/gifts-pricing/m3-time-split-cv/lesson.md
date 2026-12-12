## In-sample error lies

Give a model enough dummies and it can fit every past sale almost perfectly. That tells you nothing about the next sale. You need the error on data the model **didn't see**.

## Cross-validation

**k-fold CV:** split the data into $k$ parts (say 5). Fit on 4, measure error on the 5th, rotate, average the 5 errors. Usual metric on the log scale: **RMSE** $= \sqrt{\text{mean}(y - \hat y)^2}$. An RMSE of 0.30 means predictions are typically about 30% off.

ISLP chapter 5 does this with *random* folds. For trading, that's wrong.

## Why random splits leak the future

You will always predict **tomorrow from the past**. A random split puts some of Thursday's sales in training and some in testing. The model learns "Thursday was a hype day" from the training half and then "predicts" the test half using it. That's information you'll never have live.

It's subtle in a model without day dummies too: sales close in time share a market level, so randomly held-out sales have near-twins in training. Error looks small; live error is bigger.

**Time-split CV:** train on everything before a cutoff, test on what comes after. For more than one score, use an **expanding window**: train on days 1–30 → test 31–37; train 1–37 → test 38–44; and so on. That's also exactly what Module 8's walk-forward backtest does, so the habits line up.

## What a time split also measures

The gap between random-split and time-split error is **drift**: how much the market moves between when you fit and when you trade. A model can be excellent at explaining the past and still be stale next week. The time split charges you for that; random CV hides it.

## Worked example (from the sample market, Lantern Cat)

| | random 5-fold RMSE | time-split RMSE |
|---|---|---|
| Attributes only (123 columns) | 0.30 | 0.37 |
| Attributes + every model × backdrop combo (957 columns) | 0.33 | 0.39 |

Two lessons. Random CV understates the error you'd actually face by about 0.07, roughly 7 percentage points of pricing error, for both models. And the extra combo columns make things worse on both measures: most combos have one or two sales, so their dummies memorize noise. Skill 3.4 fixes that with ridge.

## How is this useful?

Every number you use to decide whether a model is good enough to trade must be a time-split number. If a backtest or CV result came from a random split, assume it's optimistic.
