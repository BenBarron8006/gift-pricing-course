## One coefficient per attribute value

The **hedonic model** for a gift:

$$\log p = \underbrace{\alpha_{\text{day}}}_{\text{market level}} + \underbrace{m_{\text{model}} + b_{\text{backdrop}} + s_{\text{symbol}}}_{\text{attribute premiums}} + \underbrace{\gamma \cdot \text{mint features}}_{\text{low mint}} + \varepsilon.$$

Each attribute value gets a **dummy** column (1 if the item has it, 0 if not) and its own coefficient. "Hedonic" is the economists' word for pricing a good as the sum of what its characteristics are worth, the same way housing economists price bedrooms and a garden.

## Reference levels

If you include a dummy for every model **and** an intercept, the columns are redundant: the model dummies always sum to 1, same as the intercept column. Then the coefficients aren't unique: add 5 to every model and subtract 5 from the intercept and the fit is identical. Fixes:

- **Drop one level** (the "reference") and read every other coefficient relative to it, or
- Keep all levels and use a solver that handles it (`lstsq` returns the smallest-norm solution), then only interpret **differences** between levels, or center them.

Either way: a model premium only means something **relative to another model**.

## Mint number

Low mints carry a premium, but not linearly: #7 vs #70 matters, #7,000 vs #7,700 doesn't. Use **buckets**: `mint < 100`, `100 ≤ mint < 1000`. Each bucket is a dummy with its own premium.

## Controlling for the market

Prices move over time for everybody. If a rare model happened to sell mostly during a hype week, it would look pricier than it is. Adding a **dummy per day** ($\alpha_{\text{day}}$) soaks up the market level, so attribute premiums are measured *within* days. This is a first version of Module 5's index.

## Per collection, or shared?

In Telegram, models are collection-specific; backdrops and symbols are reused across collections but needn't be worth the same everywhere. Fit **one model per collection** for now. (Pooling information across collections is Module 4's job.)

## Worked example

Fit on one collection gives $m_{\text{Amber}} = 0.62$, $m_{\text{Basalt}} = 0.10$, $b_{\text{Cobalt Glow}} = 0.25$, mint<100: 0.30. An Amber on Cobalt Glow, mint #41, versus a Basalt with the reference backdrop and a high mint:

$$\Delta \log p = (0.62 - 0.10) + 0.25 + 0.30 = 1.07 \Rightarrow e^{1.07} = 2.9\times \text{ the price}.$$

## How is this useful?

This is your first real pricing model. On the sample market you can check it against the known truth, which you can never do on real data, so do it here to learn how much to trust it.
