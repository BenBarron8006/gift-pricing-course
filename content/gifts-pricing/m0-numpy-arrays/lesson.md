Lists are fine for ten prices. For 100,000 simulated flips you want **NumPy**, the library the whole course leans on. Its one big idea: an **array** is a list of numbers you can do math on *all at once*, without writing a loop.

## Getting NumPy

Labs start with NumPy already loaded under the short name `np` (the standard nickname, from `import numpy as np`). Everything NumPy offers is reached as `np.something`.

## Arrays: math on every item at once

```python
prices = np.array([14.2, 15.0, 13.8, 40.0])
received = prices * (1 - 0.02)     # every price times 0.98, no loop
log_prices = np.log(prices)        # the log of every price
```

With a list, `prices * 0.98` would be an error; with an array, the operation applies to each item. That's called **vectorized** math. Two arrays of the same length combine item by item: `sell - buy` subtracts each pair.

Summaries: `prices.mean()`, `np.median(prices)`, `prices.std()` (standard deviation: how spread out), `prices.min()`, `prices.max()`, `len(prices)`.

`np.log` and `np.exp` undo each other: `np.exp(np.log(20))` is 20. The course works on log prices a lot (Module 1 explains why), so you'll see these two constantly.

## Yes/no arrays: picking items by a condition

```python
is_cheap = prices < 14.5           # array([True, False, True, False])
prices[is_cheap]                   # array([14.2, 13.8]): only the cheap ones
is_cheap.mean()                    # 0.5: the share that are cheap
```

A comparison on an array gives an array of True/False, one per item. Putting that inside square brackets keeps only the True items. Taking `.mean()` of True/False counts True as 1 and False as 0, so it's **the share of items where the condition holds**. That one trick ("share of simulations that lost money", "share of sales inside the interval") is in almost every lab.

Combine conditions with `&` (and) and `|` (or), with each condition in parentheses: `(prices > 14) & (prices < 16)`.

## Random numbers: simulating a market

```python
random_generator = np.random.default_rng(1)          # 1 is the seed
noise = random_generator.normal(0, 0.25, 100_000)    # 100,000 draws from a bell curve
resale_prices = 14 * np.exp(noise)
```

- `np.random.default_rng(seed)` makes a random-number generator. The **seed** makes it repeatable: same seed, same "random" numbers, so your results don't change every run.
- `.normal(center, spread, how_many)` draws bell-curve numbers. `.uniform(low, high, n)` draws evenly between two values. `.choice(values, n)` picks n items at random from an array.
- `100_000` is just 100000; the underscore is there for readability.

This is **simulation**: instead of a formula, make up 100,000 possible futures and count what happens in them. The labs use it to check every formula.

> **How is this useful?** "What's the chance this flip loses money?" becomes three lines: simulate many resale prices, compute the profit of each, take the share that's below zero.
