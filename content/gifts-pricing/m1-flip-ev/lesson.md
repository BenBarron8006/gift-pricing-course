## The question

You can buy a gift for 12 Gram. Your best guess is that it resells for about 14. Is that a good trade? You can't answer without three more numbers: the **fee**, how **uncertain** the resale price is, and what **Gram/USD** does while you hold it.

## Fees set the break-even

This course assumes the fee is **2% of the sale price, paid by the seller** (Telegram's own market since Nov 26, 2026). Other venues differ. Check yours and change `FEE` in the labs.

You receive $S(1 - f)$ for a sale at $S$. To break even on a buy at $B$:

$$S(1 - f) = B \quad\Rightarrow\quad S_{\text{break-even}} = \frac{B}{1 - f} = \frac{12}{0.98} = 12.24.$$

At 2% that's small. At the old 10% it was $13.33$: an 11% markup just to break even. Fees decide which strategies exist.

## Expected value with an uncertain resale

Say the resale price is log-normal with median $M = 14$ and $\sigma = 0.25$ (from skill 1.2). Then:

$$E[\text{profit}] = (1 - f)\, E[S] - B = 0.98 \times 14 e^{0.25^2/2} - 12 = 0.98 \times 14.44 - 12 = 2.15 \text{ Gram}.$$

Positive. But the **chance of a loss** is

$$P\big(S < 12.24\big) = P\Big(Z < \tfrac{\ln(12.24/14)}{0.25}\Big) = P(Z < -0.54) \approx 0.30.$$

A trade with positive EV can still lose 30% of the time. That's fine if you make many independent trades (law of large numbers, skill 1.3), and dangerous if you make a few big ones.

## Gram/USD: the second bet you didn't choose

Prices are in Gram, but your gains are in dollars. In log terms:

$$\text{dollar log-return} = \text{gift log-return in Gram} + \text{Gram/USD log-return}.$$

Buy at 12 Gram when Gram is \$2.00 (cost \$24). Sell for 14 Gram (receive 13.72 after fee) after Gram falls to \$1.70: you get \$23.32. **A winning gift trade lost money in dollars.** Holding gifts means holding Gram unless you hedge it.

## How is this useful?

Every strategy in Module 8 is this calculation done thousands of times: fee-adjusted break-even, distribution of resale prices, and currency exposure. Get it right on one trade first.
