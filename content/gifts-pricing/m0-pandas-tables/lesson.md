Real data is a **table**: one row per sale, one column per fact about it (time, collection, model, price...). **pandas** is the library for tables, loaded in every lab as `pd`. The course data `sales` and `listings` are pandas tables, called **DataFrames**.

## Looking at a table

```python
sales.head()          # the first 5 rows
sales.shape           # (rows, columns), e.g. (9871, 13)
sales.columns         # the column names
len(sales)            # the number of rows
```

Always look before you compute. `head()` is the fastest way to see what the columns hold.

## One column

`sales["price_gram"]` (or the shortcut `sales.price_gram`) is one column: a **Series**, which behaves like a NumPy array with labels. Everything from lesson 0.3 works on it: `sales.price_gram.median()`, `np.log(sales.price_gram)`, `sales.price_gram > 50`.

## Picking rows: filtering

This line is in almost every lab:

```python
collection_sales = sales[sales.collection == "Lantern Cat"]
```

Read it inside out:

1. `sales.collection == "Lantern Cat"` compares every row's collection with "Lantern Cat", giving True/False per row.
2. `sales[...]` with that True/False column inside keeps only the True rows.

So `collection_sales` is a smaller table: just the Lantern Cat sales. Same idea as `prices[is_cheap]` with arrays. Conditions combine with `&` and `|`, each in parentheses:

```python
cheap_cats = sales[(sales.collection == "Lantern Cat") & (sales.price_gram < 10)]
```

Labs often add `.copy()` after filtering (`sales[...].copy()`). That makes the smaller table independent, so adding columns to it doesn't touch `sales`.

## Adding a column

```python
collection_sales["log_price"] = np.log(collection_sales.price_gram)
```

Square brackets with a new name on the left creates the column, computed for every row at once.

## Group by: one answer per group

"The median price of each collection" is a **groupby**:

```python
sales.groupby("collection").price_gram.median()
```

Read it as: split the rows into groups by collection, take the price_gram column of each group, and compute its median. You get a Series with one value per collection. Swap `.median()` for `.mean()`, `.count()`, `.max()`... and swap `"collection"` for `"model"` to get one answer per model.

## Dates and times

`sales.ts` holds timestamps. `sales.ts.dt.date` gives just the date part, and subtracting two timestamps gives a time span, so this turns timestamps into day numbers 0, 1, 2...:

```python
day = (sales.ts - sales.ts.min()).dt.days
```

> **How is this useful?** "Filter to one collection, add a log-price column, group by model": that's the first three lines of most labs from Module 1 on.
