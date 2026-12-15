A table of 2,000 prices tells you almost nothing at a glance. A picture of them tells you the shape in one second: where most prices sit, how spread out they are, whether a few huge sales stretch the range. Every module in this course asks you to *look* before you model, and **matplotlib** is how you look.

## Getting matplotlib

Labs start with it loaded as `plt` (from `import matplotlib.pyplot as plt`). Making a picture always has the same three parts:

1. **Draw**: one call that puts marks on the picture, like `plt.hist(...)`.
2. **Label**: say what the axes mean, so you (and future you) can read it.
3. **Show**: `plt.show()` displays it below the code. Anything drawn after that starts a new picture.

```python
plt.hist(prices, bins=50)          # draw
plt.xlabel("price (Gram)")         # label the bottom axis
plt.ylabel("number of sales")      # label the side axis
plt.show()                         # display
```

## The three pictures this course uses most

**Histogram**, `plt.hist(values, bins=50)`: splits the range of values into 50 equal slices ("bins") and draws a bar for how many values fall in each. It answers "what do typical prices look like, and how rare are big ones?" This is the picture you'll draw most.

**Scatter**, `plt.scatter(x_values, y_values, s=4)`: one dot per item, placed by two numbers. Time of sale against price shows whether prices drift over time. `s=4` makes the dots small, and `alpha=0.4` makes them see-through so piles of dots show up darker.

**Line**, `plt.plot(x_values, y_values)`: connects points in order. Good for things that change smoothly, like average profit as you change your buy price.

## Small additions you'll see in labs

- `plt.axvline(14, color="black")` draws a vertical line at 14 (`axhline` is horizontal). Labs use it to mark a median, a price you'd pay, or zero profit.
- `plt.yscale("log")` puts the side axis on a log scale, so 10, 100 and 1,000 are evenly spaced. Module 1 explains why prices are easier to read that way.
- `label="..."` on a draw call, then `plt.legend()`, adds a key when you draw several things on one picture.
- `color="tab:orange"` picks a color. `bins=` changes how many bars a histogram has.

> **How is this useful?** Before trusting any average, draw the histogram. If one grail sale sits far to the right of everything else, you'll see it immediately, and you'll know the mean is being pulled.
