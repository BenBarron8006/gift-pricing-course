You now know enough to read most lab code. This lesson covers the handful of patterns left that show up often and look strange the first time, plus the course's own helper functions. None of them do anything new; they're shorter ways to write things you already know.

## f-strings: numbers inside text

```python
average_profit = 2.1157
print(f"average profit: {average_profit:.2f} Gram")   # average profit: 2.12 Gram
```

The `f` before the quote lets you put any value inside `{ }`. After a colon comes the format: `:.2f` is "2 decimals", `:+.2f` also shows a + sign on positive numbers, `:.1%` shows 0.297 as 29.7%.

## Unpacking and zip: several names at once

```python
low, high = 12.5, 16.0                 # low is 12.5, high is 16.0
for buy_price, profit in zip([10, 11], [4.1, 3.1]):
    print(buy_price, profit)           # 10 4.1, then 11 3.1
```

A comma on the left of `=` gives each value its own name. `zip(list_a, list_b)` walks two lists side by side, handing you one pair per turn. pandas uses the same idea: `for collection_name, collection_sales in sales.groupby("collection"):` gives you each collection's name and its table.

## List comprehensions: a loop that builds a list, in one line

```python
received = [price * (1 - FEE) for price in prices]
```

Read it as "**price × 0.98, for each price in prices**". It does exactly what this loop does:

```python
received = []
for price in prices:
    received.append(price * (1 - FEE))
```

You can add a filter at the end: `[price for price in prices if price > 20]` keeps only the prices above 20.

## lambda: a one-line function without a name

```python
def add_fee(price):
    return price * (1 + FEE)

add_fee = lambda price: price * (1 + FEE)      # the same function
```

`lambda inputs: result` makes a small function on the spot. Labs use it when a helper wants *a function* as its input and the function you have needs one extra value filled in. You'll see this exact shape:

```python
repeat(lambda random_generator: flip_at(random_generator, 12), times=2000)
```

`repeat` only knows how to call a function with one input, `random_generator`. The lambda is a tiny function that takes that one input and calls `flip_at` with the buy price 12 filled in.

## Method chains: read left to right

```python
sales.groupby("collection").price_gram.median().sort_values().round(1)
```

Each dot takes the result so far and does one more thing to it: group by collection, take the price column, take each group's median, sort them, round them. When a chain confuses you, run it one piece at a time and print each result.

## `.copy()`

`collection_sales = sales[sales.collection == "Lantern Cat"].copy()` makes a separate table. Without `.copy()`, pandas may warn when you add a column, because it can't tell whether you meant to change the original too. Use it whenever you filter a table and then add columns to the result.

## The course's own helpers

These are written in the course's `labkit` file (open it in the Workbench to read the code):

- **`repeat(trial, times=500, seed=0)`** runs `trial(random_generator)` many times with fresh random numbers and collects the results: an array if `trial` returns a number, a table if it returns a dict like `{"filled": True, "profit": 1.3}`.
- **`param("discount", 0.1, 0, 0.5)`** (Workbench only) is a number with a slider: the first run uses 0.1, and moving the slider between 0 and 0.5 reruns the code with the new value. `choose("method", "median", ["median", "mean"])` is the same with a dropdown.
- **`simulate_market(days=60, ...)`** makes a fake collection's sales where you know the true price, so you can check whether a method recovers it.
- **`walk_forward(pricer, sales)`** and **`score(preds)`** test a pricing function honestly, on days it hasn't seen. Module 8 explains why that matters.

> **How is this useful?** When a lab line looks like noise, it's almost always one of these patterns. Spot the pattern, rewrite the line the long way in your head (or in the code), and it becomes ordinary Python.
