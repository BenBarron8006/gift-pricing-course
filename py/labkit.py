"""Workbench helpers. Loaded into every Workbench run (and the Sandbox) as plain names.

    param(name, default, lo, hi, step)  a number you control with a slider
    choose(name, default, options)       a value you pick from a dropdown
    simulate_market(...)                 a fake market where you know the true price
    repeat(trial, n)                     run a random experiment many times
    walk_forward(pricer, sales)          test a pricing algorithm on days it hasn't seen
    score(preds)                         error, coverage and width of those predictions

Everything is plain numpy/pandas so you can read it: Explain code works on this file too.
"""
import math

import numpy as np
import pandas as pd

# Slider values sent by the page before a run, and the controls the code asked for during it.
_values = {}
_specs = []


def _begin(values=None):
    """Called by the page before each run."""
    global _values, _specs
    _values = dict(values or {})
    _specs = []


def _register(spec):
    if all(s["name"] != spec["name"] for s in _specs):
        _specs.append(spec)


def param(name, default, lo, hi, step=None, label=None):
    """A number controlled by a slider. The first run uses `default`; move the slider and the code reruns."""
    if step is None:
        step = 1 if all(float(x).is_integer() for x in (default, lo, hi)) else (hi - lo) / 100
    is_int = float(step).is_integer() and float(default).is_integer() and float(lo).is_integer()
    _register(dict(kind="range", name=name, default=default, lo=lo, hi=hi, step=step, label=label or name))
    v = _values.get(name, default)
    v = min(max(float(v), lo), hi)
    return int(round(v)) if is_int else v


def choose(name, default, options, label=None):
    """A value picked from a dropdown of `options`."""
    options = list(options)
    _register(dict(kind="choice", name=name, default=default, options=[str(o) for o in options], label=label or name))
    v = _values.get(name, str(default))
    for o in options:
        if str(o) == str(v):
            return o
    return default


def repeat(trial, n=500, seed=0):
    """Run `trial(rng)` n times with independent random numbers and collect the results.

    If trial returns a number you get a numpy array; if it returns a dict you get a DataFrame
    with one row per run. This is how you find out what an algorithm does *on average* and
    how much it varies, instead of trusting one lucky run.
    """
    rng = np.random.default_rng(seed)
    out = [trial(rng) for _ in range(int(n))]
    if out and isinstance(out[0], dict):
        return pd.DataFrame(out)
    return np.asarray(out)


def simulate_market(days=60, sales_per_day=20, vol=0.03, drift=0.0, noise=0.25, tails=0,
                    n_models=12, model_sd=0.4, shock_day=None, shock=0.0, base=20.0, seed=0):
    """One fake collection where you know the truth.

    true log-price of a sale = log(base) + index[day] + model effect
      index:  a random walk (daily sd `vol`, mean step `drift`), plus a jump of `shock` on `shock_day`
      model:  each of `n_models` models has a fixed premium, sd `model_sd`, rarer = fewer sales
    actual log-price = true log-price + noise (sd `noise`; `tails` > 0 uses a t distribution with
    that many degrees of freedom, so a few sales are wild)

    Returns a DataFrame of sales sorted by time, with columns
      day, ts, model, price (what you see), true_price (what you're trying to learn), true_log.
    The daily index is in `.attrs["index"]` and the model premiums in `.attrs["model_effect"]`.
    """
    rng = np.random.default_rng(seed)
    steps = rng.normal(drift, vol, days)
    steps[0] = 0.0
    if shock_day is not None and 0 <= shock_day < days:
        steps[shock_day] += shock
    index = np.cumsum(steps)
    w = 1.0 / np.arange(1, n_models + 1) ** 0.8
    w /= w.sum()
    effect = rng.normal(0, model_sd, n_models) - 0.3 * np.log(w / w.mean()) * (model_sd > 0)
    effect -= np.average(effect, weights=w)
    names = [f"Model {chr(65 + i % 26)}{i // 26 or ''}" for i in range(n_models)]
    rows = []
    for d in range(days):
        n = rng.poisson(sales_per_day)
        if n == 0:
            continue
        m = rng.choice(n_models, n, p=w)
        true_log = math.log(base) + index[d] + effect[m]
        if tails and tails > 0:
            e = rng.standard_t(tails, n) * noise * (math.sqrt((tails - 2) / tails) if tails > 2 else 0.5)
        else:
            e = rng.normal(0, noise, n)
        secs = np.sort(rng.uniform(0, 86400, n))
        rows.append(pd.DataFrame({
            "day": d,
            "ts": pd.Timestamp("2026-01-01") + pd.to_timedelta(d * 86400 + secs, unit="s"),
            "model": np.array(names)[m],
            "price": np.round(np.exp(true_log + e), 2),
            "true_price": np.exp(true_log),
            "true_log": true_log,
        }))
    cols = ["day", "ts", "model", "price", "true_price", "true_log"]
    df = pd.concat(rows, ignore_index=True) if rows else pd.DataFrame(columns=cols)
    df.attrs["index"] = index
    df.attrs["model_effect"] = dict(zip(names, effect))
    df.attrs["noise"] = noise
    return df


def walk_forward(pricer, sales, start_day=10, level=0.9, day_col="day"):
    """Test `pricer` the honest way: each day it sees only earlier sales, then predicts that day's.

    pricer(history, today) gets
      history: every sale before today (all columns, prices included)
      today:   today's sales with the price columns removed
    and returns (point, lo, hi): three numbers or three arrays (one per row of today),
    in Gram, where lo..hi is meant to catch `level` of sales.

    Returns one row per predicted sale: day, model, price, point, lo, hi (and true_price if known).
    """
    hidden = [c for c in ("price", "price_gram", "true_price", "true_log") if c in sales.columns]
    out = []
    for d in sorted(sales[day_col].unique()):
        if d < start_day:
            continue
        hist = sales[sales[day_col] < d]
        today = sales[sales[day_col] == d]
        if len(hist) == 0 or len(today) == 0:
            continue
        point, lo, hi = pricer(hist, today.drop(columns=hidden))
        n = len(today)
        res = pd.DataFrame({
            "day": d,
            "point": np.broadcast_to(np.asarray(point, float), n),
            "lo": np.broadcast_to(np.asarray(lo, float), n),
            "hi": np.broadcast_to(np.asarray(hi, float), n),
        }, index=today.index)
        for c in ("model", "price", "price_gram", "true_price"):
            if c in today.columns:
                res[c] = today[c].to_numpy()
        out.append(res)
    if not out:
        raise ValueError("walk_forward: no days to predict. Is start_day past the end of the data?")
    return pd.concat(out)


def score(preds, level=0.9):
    """How good were the predictions? Returns a dict (all errors in log space, so 0.10 is about 10%).

    log_mae    typical miss of the point estimate against the actual sale
    true_mae   typical miss against the *true* price (only on simulated data): this is the one
               that says whether you learned the price or just got lucky with noise
    coverage   share of sales inside lo..hi (aim for `level`)
    width      typical interval width, as a ratio hi/lo
    """
    price = preds["price"] if "price" in preds else preds["price_gram"]
    lp, lpt = np.log(price), np.log(preds["point"])
    out = {
        "n": int(len(preds)),
        "log_mae": float(np.mean(np.abs(lp - lpt))),
        "coverage": float(np.mean((price >= preds["lo"]) & (price <= preds["hi"]))),
        "width": float(np.exp(np.median(np.log(preds["hi"] / preds["lo"])))),
    }
    if "true_price" in preds:
        out["true_mae"] = float(np.mean(np.abs(np.log(preds["true_price"]) - lpt)))
    return out


def scoreboard(pricers, sales, start_day=10, level=0.9):
    """Run walk_forward + score for several pricers ({name: function}) and return a table."""
    rows = {name: score(walk_forward(f, sales, start_day, level), level) for name, f in pricers.items()}
    table = pd.DataFrame(rows).T.round(3)
    table["n"] = table["n"].astype(int)
    return table


__all__ = ["param", "choose", "repeat", "simulate_market", "walk_forward", "score", "scoreboard"]
