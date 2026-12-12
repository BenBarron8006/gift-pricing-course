## Ranks, generalized

Skill 2.3 used ranks of **prices**. Conformal prediction uses ranks of **errors**. That lets you wrap *any* price model (a median, a regression, Module 4's multilevel model) in an interval with a coverage guarantee, without trusting the model's own error formula.

## Split conformal, step by step

1. **Split** your past sales by time into a **training** set and a **calibration** set.
2. **Fit** any predictor $\hat y(x)$ on training only. (Here: log-price predicted from attributes, or just the collection's median.)
3. On calibration, compute each sale's **score**: how wrong the model was, $r_i = |y_i - \hat y(x_i)|$.
4. Let $n$ be the number of calibration sales. Take $q$ = the $\lceil (n + 1)(1 - \alpha) \rceil$-th smallest score. For 90%, $\alpha = 0.1$.
5. The interval for a new sale is $\hat y(x_{new}) \pm q$.

**Why it works.** If the new sale is exchangeable with the calibration sales, its score is equally likely to rank anywhere among the $n + 1$ scores (skill 2.3 again). So $P(r_{new} \le q) \ge 1 - \alpha$, for **any** model, good or bad. A bad model just gives a wide $q$.

**Worked example.** 99 calibration sales, 90%: $\lceil 100 \times 0.9 \rceil = 90$, so $q$ is the 90th smallest of the 99 errors. If $q = 0.45$ and the model predicts $\log 20$ for an item, the interval is $20e^{\pm 0.45}$ = 12.8 to 31.4 Gram.

## The catch: "exchangeable" means "the market didn't move"

The guarantee is about calibration sales and the new sale being interchangeable. If the collection's index jumps 25% after a hype post, errors on new sales are systematically bigger than calibration errors and coverage falls below 90%. That's not a flaw of conformal, it's information: **falling coverage is your drift alarm.**

That's why the milestone says "check coverage on the following week's sales". You write down intervals today and grade them next week. Coverage between about 85% and 95% (for a 90% target) is fine. Consistently below means the model is stale; recalibrate on recent data, or wait for Module 5's market index.

## How is this useful?

Conformal turns any point model into an interval you can trade on, and gives you an honest grade for it. The capstone gate's first test is exactly this: 90% intervals must cover 85–95% of real sales during paper trading.
