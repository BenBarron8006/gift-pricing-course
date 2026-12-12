## The problem with "let the data speak"

A brand-new backdrop sold 3 times, each about 50% above what the model predicts. Is it a +50% backdrop? Most backdrops are worth within ±25% of average. Three sales is barely anything (skill 1.3: SE ≈ $0.25/\sqrt3 = 0.14$). You *already believe* something before seeing these 3 sales. Bayesian inference is the arithmetic of combining that belief with the data.

## Bayes' rule

$$\underbrace{p(\theta \mid \text{data})}_{\text{posterior}} \;\propto\; \underbrace{p(\text{data} \mid \theta)}_{\text{likelihood (Module 2)}} \times \underbrace{p(\theta)}_{\text{prior}}.$$

The likelihood is the same function you maximized in skill 2.2. The prior says which values of $\theta$ were plausible before. Multiply, renormalize, done. Everything else is technique.

## Example 1: will it sell within 24 hours? (Beta–Binomial)

Prior on the sell-through rate $p$: $\text{Beta}(a, b)$, which acts like **$a$ past successes and $b$ past failures**. Observe $k$ sales out of $n$ listings. The posterior is

$$\text{Beta}(a + k,\; b + n - k), \qquad \text{posterior mean} = \frac{a + k}{a + b + n}.$$

With a $\text{Beta}(2, 2)$ prior (mild: "probably around half") and 7 of 10 sold: $\text{Beta}(9, 5)$, mean $9/14 = 0.64$. The MLE was 0.70; the prior pulled it toward 0.5 by about the weight of 4 pseudo-listings.

## Example 2: a backdrop premium (Normal–Normal)

Prior: premium $\theta \sim N(\mu_0, \tau^2)$, here $N(0, 0.2^2)$ ("most backdrops are within about ±40%"). Data: $n$ sales whose residuals average $\bar r$, each with noise sd $\sigma$. The posterior is normal with

$$\text{precision} = \frac{1}{\tau^2} + \frac{n}{\sigma^2}, \qquad \text{mean} = \frac{\frac{1}{\tau^2}\mu_0 + \frac{n}{\sigma^2}\bar r}{\frac{1}{\tau^2} + \frac{n}{\sigma^2}}.$$

**Precision** (1/variance) is "how much information". The posterior mean is a precision-weighted average of the prior mean and the data.

**Worked example.** $\bar r = 0.5$ from $n = 3$ sales, $\sigma = 0.25$, prior $N(0, 0.2^2)$:

- prior precision $1/0.04 = 25$; data precision $3/0.0625 = 48$;
- posterior mean $= \frac{25 \cdot 0 + 48 \cdot 0.5}{73} = 0.33$; posterior sd $= 1/\sqrt{73} = 0.12$.

So: probably a premium backdrop (+39%, not +65%), with real uncertainty left.

## Priors as pseudo-data

Rewrite the weight on the data: $\frac{n/\sigma^2}{1/\tau^2 + n/\sigma^2} = \frac{n}{n + \sigma^2/\tau^2}$. The prior is worth $\sigma^2/\tau^2$ **pseudo-sales** ($0.0625/0.04 \approx 1.6$ here). Compare ridge in skill 3.4: weight $\frac{n}{n + \lambda}$. **Ridge is this Bayesian update with $\lambda = \sigma^2/\tau^2$.** Same answer, now with a reason for the value of $\lambda$.

## How is this useful?

Every thin item gets a sensible price and an honest uncertainty, instead of a wild raw average or no price at all. The next skills choose the prior *from the data* (other backdrops), which is partial pooling.
