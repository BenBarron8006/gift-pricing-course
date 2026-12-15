"""Workbench helpers. Loaded into every Workbench run (and the Sandbox) as plain names.

    param(name, default, lo, hi, step)  a number you control with a slider
    choose(name, default, options)       a value you pick from a dropdown
    simulate_market(...)                 a fake market where you know the true price
    repeat(trial, times)                 run a random experiment many times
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
    value = _values.get(name, default)
    value = min(max(float(value), lo), hi)
    return int(round(value)) if is_int else value


def choose(name, default, options, label=None):
    """A value picked from a dropdown of `options`."""
    options = list(options)
    _register(dict(kind="choice", name=name, default=default, options=[str(o) for o in options], label=label or name))
    picked = _values.get(name, str(default))
    for option in options:
        if str(option) == str(picked):
            return option
    return default


def repeat(trial, times=500, seed=0):
    """Run `trial(random_generator)` `times` times, with fresh random numbers each time, and collect the results.

    If trial returns a number you get a numpy array; if it returns a dict you get a DataFrame
    with one row per run. This is how you find out what an algorithm does *on average* and
    how much it varies, instead of trusting one lucky run.
    """
    random_generator = np.random.default_rng(seed)
    results = [trial(random_generator) for _ in range(int(times))]
    if results and isinstance(results[0], dict):
        return pd.DataFrame(results)
    return np.asarray(results)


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
    random_generator = np.random.default_rng(seed)
    # The market level: a random walk. Each day it moves by a random step.
    daily_steps = random_generator.normal(drift, vol, days)
    daily_steps[0] = 0.0
    if shock_day is not None and 0 <= shock_day < days:
        daily_steps[shock_day] += shock
    market_level = np.cumsum(daily_steps)
    # Popularity of each model: the first is most common, later ones rarer.
    popularity = 1.0 / np.arange(1, n_models + 1) ** 0.8
    popularity /= popularity.sum()
    # Each model's premium: random, plus extra for rarer models.
    premium = random_generator.normal(0, model_sd, n_models) - 0.3 * np.log(popularity / popularity.mean()) * (model_sd > 0)
    premium -= np.average(premium, weights=popularity)
    model_names = [f"Model {chr(65 + i % 26)}{i // 26 or ''}" for i in range(n_models)]
    daily_tables = []
    for day in range(days):
        n_sales_today = random_generator.poisson(sales_per_day)
        if n_sales_today == 0:
            continue
        which_model = random_generator.choice(n_models, n_sales_today, p=popularity)
        true_log = math.log(base) + market_level[day] + premium[which_model]
        if tails and tails > 0:
            scale = math.sqrt((tails - 2) / tails) if tails > 2 else 0.5
            sale_noise = random_generator.standard_t(tails, n_sales_today) * noise * scale
        else:
            sale_noise = random_generator.normal(0, noise, n_sales_today)
        seconds_into_day = np.sort(random_generator.uniform(0, 86400, n_sales_today))
        daily_tables.append(pd.DataFrame({
            "day": day,
            "ts": pd.Timestamp("2026-01-01") + pd.to_timedelta(day * 86400 + seconds_into_day, unit="s"),
            "model": np.array(model_names)[which_model],
            "price": np.round(np.exp(true_log + sale_noise), 2),
            "true_price": np.exp(true_log),
            "true_log": true_log,
        }))
    columns = ["day", "ts", "model", "price", "true_price", "true_log"]
    market = pd.concat(daily_tables, ignore_index=True) if daily_tables else pd.DataFrame(columns=columns)
    market.attrs["index"] = market_level
    market.attrs["model_effect"] = dict(zip(model_names, premium))
    market.attrs["noise"] = noise
    return market


def walk_forward(pricer, sales, start_day=10, level=0.9, day_col="day"):
    """Test `pricer` the honest way: each day it sees only earlier sales, then predicts that day's.

    pricer(history, today) gets
      history: every sale before today (all columns, prices included)
      today:   today's sales with the price columns removed
    and returns (point, lo, hi): three numbers or three arrays (one per row of today),
    in Gram, where lo..hi is meant to catch `level` of sales.

    Returns one row per predicted sale: day, model, price, point, lo, hi (and true_price if known).
    """
    hidden_columns = [col for col in ("price", "price_gram", "true_price", "true_log") if col in sales.columns]
    daily_results = []
    for day in sorted(sales[day_col].unique()):
        if day < start_day:
            continue
        history = sales[sales[day_col] < day]       # everything before today
        today = sales[sales[day_col] == day]
        if len(history) == 0 or len(today) == 0:
            continue
        point, lo, hi = pricer(history, today.drop(columns=hidden_columns))
        n_today = len(today)
        result = pd.DataFrame({
            "day": day,
            "point": np.broadcast_to(np.asarray(point, float), n_today),
            "lo": np.broadcast_to(np.asarray(lo, float), n_today),
            "hi": np.broadcast_to(np.asarray(hi, float), n_today),
        }, index=today.index)
        for col in ("model", "price", "price_gram", "true_price"):
            if col in today.columns:
                result[col] = today[col].to_numpy()
        daily_results.append(result)
    if not daily_results:
        raise ValueError("walk_forward: no days to predict. Is start_day past the end of the data?")
    return pd.concat(daily_results)


def score(preds, level=0.9):
    """How good were the predictions? Returns a dict (all errors in log space, so 0.10 is about 10%).

    log_mae    typical miss of the point estimate against the actual sale
    true_mae   typical miss against the *true* price (only on simulated data): this is the one
               that says whether you learned the price or just got lucky with noise
    coverage   share of sales inside lo..hi (aim for `level`)
    width      typical interval width, as a ratio hi/lo
    """
    actual_price = preds["price"] if "price" in preds else preds["price_gram"]
    log_actual, log_predicted = np.log(actual_price), np.log(preds["point"])
    result = {
        "n": int(len(preds)),
        "log_mae": float(np.mean(np.abs(log_actual - log_predicted))),
        "coverage": float(np.mean((actual_price >= preds["lo"]) & (actual_price <= preds["hi"]))),
        "width": float(np.exp(np.median(np.log(preds["hi"] / preds["lo"])))),
    }
    if "true_price" in preds:
        result["true_mae"] = float(np.mean(np.abs(np.log(preds["true_price"]) - log_predicted)))
    return result


def scoreboard(pricers, sales, start_day=10, level=0.9):
    """Run walk_forward + score for several pricers ({name: function}) and return a table."""
    rows = {name: score(walk_forward(pricer, sales, start_day, level), level) for name, pricer in pricers.items()}
    table = pd.DataFrame(rows).T.round(3)
    table["n"] = table["n"].astype(int)
    return table


__all__ = ["param", "choose", "repeat", "simulate_market", "walk_forward", "score", "scoreboard"]
