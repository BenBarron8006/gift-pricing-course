One price is a number. Many prices are a **list**. This lesson is how to hold many values, do something to each, make decisions, and package steps into your own functions.

## Lists: many values under one name

```python
prices = [14.2, 15.0, 13.8, 40.0, 14.6]
```

Square brackets, values separated by commas. Useful things to do with a list:

- `len(prices)` is 5: how many items.
- `prices[0]` is 14.2. **Python counts from 0**, so the first item is `[0]`, the second `[1]`, and `prices[-1]` is the last one (14.6).
- `prices[1:3]` is a **slice**: items 1 and 2 (the end number is *not* included), so `[15.0, 13.8]`.
- `sorted(prices)` gives a new list, smallest first. `sum(prices)`, `min(prices)`, `max(prices)` do what they say.

## Loops: do something for each item

```python
for price in prices:
    received = price * (1 - 0.02)
    print(f"sold at {price}, received {received:.2f}")
```

Read it as "for each price in prices, do the indented lines". The name after `for` (`price`) takes each value in turn. **The indentation (4 spaces) is part of the code**: it's how Python knows which lines are inside the loop. When the indentation stops, the loop is over.

`for i in range(5):` loops with `i` = 0, 1, 2, 3, 4. You'll see `range` when the code needs a counter.

## if: making a decision

```python
if price > 20:
    print("unusually expensive")
elif price < 10:
    print("unusually cheap")
else:
    print("normal")
```

Python checks the conditions top to bottom and runs the first indented block whose condition is True. `elif` means "else, if". `and`, `or` and `not` combine conditions.

## Your own functions

When you'd do the same steps more than once, name them:

```python
def profit_of_flip(buy_price, sell_price, fee=0.02):
    """Profit in Gram of buying and reselling one gift."""
    received = sell_price * (1 - fee)
    return received - buy_price

profit_of_flip(12, 15)            # 2.7
profit_of_flip(12, 15, fee=0.10)  # 1.5
```

- `def` starts a function, then its name, then its **inputs** in parentheses. `fee=0.02` gives an input a default, so you can leave it out.
- The text in triple quotes is a description (a *docstring*).
- `return` hands a value back to whoever called the function.
- **Defining a function doesn't run it.** The indented lines only run when you call it, like `profit_of_flip(12, 15)`.

Names created inside a function (`received` here) exist only while it runs.

## Dictionaries: look up a value by name

```python
fees = {"MRKT": 0.02, "Portals": 0.05}
fees["MRKT"]      # 0.02
```

Curly braces, `key: value` pairs. Use one when you want to find something by a label rather than by position. The course uses them for results tables and settings.

> **How is this useful?** Every simulation in the course is a loop ("do this 10,000 times"), every pricing rule is a function ("given the history, return a price"), and every lab collects results in a list or dictionary.
