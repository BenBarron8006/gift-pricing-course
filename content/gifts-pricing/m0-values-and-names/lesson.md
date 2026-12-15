Python runs your code **top to bottom, one line at a time**. Most lines do one of two things: make a value and give it a name, or show something on screen. This lesson covers just those two, with gift prices.

## Giving a value a name

```python
buy_price = 12.0
```

Read `=` as **"is now"**: "buy_price is now 12.0". It is not a maths equation. The name goes on the left, the value on the right. After this line, writing `buy_price` anywhere means 12.0.

You can compute with names and store the answer under a new name:

```python
fee = 0.02                              # 2% marketplace fee
sell_price = 15.0
received = sell_price * (1 - fee)       # 14.7: what you actually get
profit = received - buy_price           # 2.7
```

- `*` multiplies, `/` divides, `+` and `-` as usual, `**` is "to the power of" (`3 ** 2` is 9).
- Everything after `#` on a line is a **comment**: a note for humans. Python ignores it.
- The order matters. `profit` can only be computed after `received` exists, because Python runs top to bottom.

Names are case-sensitive and can't contain spaces, so the course uses underscores: `buy_price`, not `buy price`. A good name says what the value *is*. This course always picks the long, obvious name.

## Kinds of values

| Kind | Examples | Python calls it |
|---|---|---|
| Whole number | `100`, `-3` | `int` |
| Decimal number | `12.0`, `0.02` | `float` |
| Text | `"Lantern Cat"` | `str` (string). Always in quotes. |
| Yes/no | `True`, `False` | `bool` |

Comparisons give yes/no values: `profit > 0` is `True` when profit is positive. `==` (two equals signs) asks "are these equal?"; one `=` stores a value. Mixing them up is the most common beginner bug.

## Showing results: `print` and f-strings

`print(profit)` shows the value. To mix text and numbers, put an `f` before the quotes and the names inside curly braces:

```python
print(f"profit: {profit} Gram")         # profit: 2.7 Gram
print(f"profit: {profit:.1f} Gram")     # .1f = one decimal place
print(f"fee: {fee:.0%}")                # .0% = as a percent, no decimals: 2%
```

That `f"...{name}..."` pattern is everywhere in the course labs. The part after `:` inside the braces is only formatting; you can ignore it when reading.

## Calling functions

`print(...)` is a **function**: a named piece of code you run by writing its name and parentheses. What's inside the parentheses are its inputs. You'll meet many: `round(2.666, 2)` gives 2.67, `abs(-3)` gives 3, `len(...)` counts items. A function usually **returns** a value you can store: `rounded = round(profit, 1)`.

> **How is this useful?** Every lab starts by naming the numbers it works with (a fee, a buy price, a collection). When you can read `received = sell_price * (1 - fee)` as a sentence, you can read the rest.
