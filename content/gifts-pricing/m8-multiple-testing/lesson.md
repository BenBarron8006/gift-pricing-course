## The trap

You try the flagger with 5 thresholds × 4 hold times × 2 polling speeds = 40 variants, and keep the best. Even if **none** of them has any edge, the best of 40 will look good. You didn't find an edge; you found the luckiest coin.

## The Sharpe ratio and its noise

The **Sharpe ratio** of a strategy is mean return ÷ sd of return, per period (here per day):

$$\widehat{SR} = \frac{\bar r}{s_r}.$$

It's an estimate, with standard error roughly

$$\text{SE}(\widehat{SR}) \approx \sqrt{\frac{1 + \widehat{SR}^2/2}{T}}$$

for $T$ periods. With 120 days and a true SR of 0, the SE is about $1/\sqrt{120} = 0.091$ per day, which annualizes (×√365) to about 1.7. A zero-skill strategy will often show an annualized Sharpe above 1 over four months, by chance alone.

## The expected best of N

If $N$ independent zero-skill strategies each have estimated Sharpe with sd $\sigma_{SR}$, the **expected maximum** is approximately

$$SR_0 = \sigma_{SR}\Big[(1 - \gamma)\,\Phi^{-1}\big(1 - \tfrac1N\big) + \gamma\,\Phi^{-1}\big(1 - \tfrac{1}{Ne}\big)\Big], \qquad \gamma \approx 0.5772.$$

The bracket grows slowly with $N$: about 1.57 for 10 trials, **2.19 for 40**, 2.53 for 100, 3.26 for 1,000. So the best of 40 is expected to sit about 2.2 standard errors above zero, with no skill at all.

## Deflating

The **deflated Sharpe ratio** asks: what's the probability that the true Sharpe exceeds $SR_0$, the level luck alone would produce?

$$DSR = \Phi\left( \frac{(\widehat{SR} - SR_0)\sqrt{T - 1}}{\sqrt{1 - \hat\gamma_3\,\widehat{SR} + \frac{\hat\gamma_4 - 1}{4}\widehat{SR}^2}} \right),$$

where $\hat\gamma_3$ is the skewness and $\hat\gamma_4$ the kurtosis of the returns (3 for normal). Fat tails and negative skew, both common in flipping, make the denominator bigger and the DSR smaller.

Read it as a probability: DSR = 0.97 means "very likely real, even after accounting for the 40 tries". DSR = 0.40 means "consistent with luck". The capstone gate asks for a deflated Sharpe above 0 in the sense of **$\widehat{SR}$ above $SR_0$**, i.e. DSR above 0.5; aim higher before real money.

## The habit that makes this possible

You can only deflate if you **count your trials**. Log every variant you run, including the ones you abandoned after a glance. If you don't know N, you can't correct for it, and your best result is uninterpretable.

## How is this useful?

It's the antidote to the most common way smart people lose money with backtests: honest code, honest costs, and then picking the best of many.
