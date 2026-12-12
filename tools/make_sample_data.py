"""Generate the synthetic sample market used by the course labs.

Everything here is fake: four invented collections with known "true" price
rules, so labs can check whether a method recovers the truth before you
trust it on real data. It also plants "lemons" among the listings: items with a hidden defect that
look cheap to an attribute model. Informed bots skip them, so they survive to be
bought by you (adverse selection; Module 8).
Run:  python tools/make_sample_data.py
Writes data/sample_sales.csv, data/sample_listings.csv, data/sample_truth.json.
"""
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

SEED = 20261212
DAYS = 60
END = pd.Timestamp("2026-12-10")
OUT = Path(__file__).resolve().parent.parent / "data"

COLLECTIONS = {
    # name: (base log-price in Gram, sales per day, n_models, n_backdrops, n_symbols)
    "Lantern Cat": (math.log(14), 70, 30, 40, 50),
    "Ice Comet": (math.log(40), 35, 25, 40, 50),
    "Velvet Rose": (math.log(6), 110, 35, 40, 50),
    "Tiny Rocket": (math.log(150), 8, 20, 40, 50),
}
VENUES = ["MRKT", "Portals", "Telegram", "Other"]
VENUE_P = [0.44, 0.34, 0.12, 0.10]
WORDS = ["Amber", "Basalt", "Cobalt", "Dune", "Ember", "Fjord", "Garnet", "Haze",
         "Indigo", "Jade", "Kelp", "Lilac", "Moss", "Nectar", "Onyx", "Pearl",
         "Quartz", "Rust", "Sable", "Teal", "Umber", "Violet", "Wren", "Xenon",
         "Yarrow", "Zinc", "Aurora", "Birch", "Cinder", "Delta", "Echo", "Flint",
         "Glacier", "Harbor", "Iris", "Juniper", "Krill", "Lotus", "Mist", "Nova",
         "Opal", "Prism", "Quill", "Raven", "Slate", "Tundra", "Ultra", "Vapor",
         "Willow", "Yeti"]


def rarities(rng, n):
    """Zipf-like rarity in permille (per 1000 items), summing to ~1000."""
    w = 1.0 / np.arange(1, n + 1) ** 0.9
    w = w * rng.uniform(0.7, 1.3, n)
    w = w / w.sum() * 1000
    return np.maximum(np.round(w, 1), 0.5)


def main():
    rng = np.random.default_rng(SEED)
    days = pd.date_range(END - pd.Timedelta(days=DAYS - 1), END, freq="D")
    # Gram/USD: random walk, ~3%/day vol, with a drop in the last 3 weeks.
    gram = 2.0 * np.exp(np.cumsum(rng.normal(0, 0.03, DAYS) - np.r_[np.zeros(DAYS - 21), np.full(21, 0.006)]))
    truth = {"note": "Synthetic. True log-price = base + index[day] + model + backdrop + symbol + mint + noise.",
             "noise_sd": 0.25, "fee": 0.02, "collections": {}}
    sales, listings, lemons = [], [], []
    lid = 0
    for cname, (base, rate, nm, nb, ns) in COLLECTIONS.items():
        m_r, b_r, s_r = rarities(rng, nm), rarities(rng, nb), rarities(rng, ns)
        # Premium: rarer is pricier, plus idiosyncratic taste that rarity doesn't explain.
        m_eff = -0.35 * np.log(m_r / m_r.mean()) + rng.normal(0, 0.25, nm)
        b_eff = -0.15 * np.log(b_r / b_r.mean()) + rng.normal(0, 0.20, nb)
        s_eff = -0.05 * np.log(s_r / s_r.mean()) + rng.normal(0, 0.08, ns)
        m_eff -= np.average(m_eff, weights=m_r)
        b_eff -= np.average(b_eff, weights=b_r)
        s_eff -= np.average(s_eff, weights=s_r)
        models = [f"{WORDS[i]} {cname.split()[1]}" for i in range(nm)]
        backs = [f"{WORDS[(i * 7) % len(WORDS)]} {['Glow', 'Dusk', 'Tide', 'Smoke'][i % 4]}" for i in range(nb)]
        syms = [f"{WORDS[(i * 11) % len(WORDS)]} Mark {i}" for i in range(ns)]
        # Collection index: random walk with one hype spike and decay.
        steps = rng.normal(0, 0.035, DAYS)
        spike = DAYS - rng.integers(10, 40)
        steps[spike] += 0.35
        idx = np.cumsum(steps) - 0.02 * np.maximum(0, np.arange(DAYS) - spike)
        idx -= idx[0]
        supply = 5000 + int(rng.integers(0, 15000))
        truth["collections"][cname] = {
            "base": base, "supply": supply, "index": dict(zip(days.strftime("%Y-%m-%d"), idx.round(4))),
            "model": dict(zip(models, m_eff.round(4))), "backdrop": dict(zip(backs, b_eff.round(4))),
            "symbol": dict(zip(syms, s_eff.round(4))), "mint_lt_100": 0.30, "mint_lt_1000": 0.08,
            "model_rarity": dict(zip(models, m_r)), "backdrop_rarity": dict(zip(backs, b_r)),
            "symbol_rarity": dict(zip(syms, s_r)),
        }

        def draw_items(n):
            mi = rng.choice(nm, n, p=m_r / m_r.sum())
            bi = rng.choice(nb, n, p=b_r / b_r.sum())
            si = rng.choice(ns, n, p=s_r / s_r.sum())
            mint = rng.integers(1, supply + 1, n)
            return mi, bi, si, mint

        def true_log(mi, bi, si, mint, d):
            return (base + idx[d] + m_eff[mi] + b_eff[bi] + s_eff[si]
                    + np.where(mint < 100, 0.30, np.where(mint < 1000, 0.08, 0.0)))

        for d, day in enumerate(days):
            n = rng.poisson(rate * math.exp(0.8 * (idx[d] - idx.mean())))
            if n == 0:
                continue
            mi, bi, si, mint = draw_items(n)
            # Heavy tails: t-distributed noise with 4 d.o.f., scaled to sd ~0.25.
            noise = rng.standard_t(4, n) * 0.25 / math.sqrt(2)
            lp = true_log(mi, bi, si, mint, d) + noise
            secs = np.sort(rng.integers(0, 86400, n))
            for k in range(n):
                sales.append({
                    "ts": (day + pd.Timedelta(seconds=int(secs[k]))).isoformat(),
                    "collection": cname, "gift_id": f"{cname.replace(' ', '')}-{mint[k]}", "mint": int(mint[k]),
                    "model": models[mi[k]], "model_rarity": m_r[mi[k]],
                    "backdrop": backs[bi[k]], "backdrop_rarity": b_r[bi[k]],
                    "symbol": syms[si[k]], "symbol_rarity": s_r[si[k]],
                    "price_gram": round(float(math.exp(lp[k])), 2),
                    "venue": rng.choice(VENUES, p=VENUE_P), "gram_usd": round(float(gram[d]), 4),
                })
        # Listings over the last 21 days. List price = value * markup; time to sell
        # rises steeply with the markup (this is Module 6's demand curve).
        for d in range(DAYS - 21, DAYS):
            n = rng.poisson(rate * 0.9)
            mi, bi, si, mint = draw_items(n)
            val = true_log(mi, bi, si, mint, d)
            markup = rng.normal(0.10, 0.22, n)
            # A few sellers who misprice badly (the opportunities, and the traps).
            oops = rng.random(n) < 0.03
            markup[oops] = rng.normal(-0.45, 0.15, oops.sum())
            # Lemons: items with a hidden defect worth -0.5 in log price that the
            # attributes don't show (informed traders know; your model doesn't).
            lemon = (rng.random(n) < 0.04) & ~oops
            val = val - 0.5 * lemon
            markup[lemon] = rng.normal(0.0, 0.15, lemon.sum())
            hazard = 0.25 * np.exp(-6.0 * markup)  # sales per day
            t_sell = rng.exponential(1 / hazard)
            # Truly underpriced listings get sniped by faster bots: mostly within minutes.
            t_sell = np.where(markup < -0.25, rng.exponential(0.01, n), t_sell)
            start = days[d] + pd.to_timedelta(rng.integers(0, 86400, n), unit="s")
            for k in range(n):
                lid += 1
                if lemon[k]:
                    lemons.append(lid)
                sold_at = start[k] + pd.Timedelta(days=float(t_sell[k]))
                done = sold_at <= END + pd.Timedelta(days=1)
                listings.append({
                    "listing_id": lid, "listed_at": start[k].isoformat(), "collection": cname,
                    "gift_id": f"{cname.replace(' ', '')}-{mint[k]}", "mint": int(mint[k]),
                    "model": models[mi[k]], "model_rarity": m_r[mi[k]],
                    "backdrop": backs[bi[k]], "backdrop_rarity": b_r[bi[k]],
                    "symbol": syms[si[k]], "symbol_rarity": s_r[si[k]],
                    "list_price_gram": round(float(math.exp(val[k] + markup[k])), 2),
                    "venue": rng.choice(VENUES, p=VENUE_P),
                    "sold_at": sold_at.isoformat() if done else "",
                })
    OUT.mkdir(exist_ok=True)
    pd.DataFrame(sales).sort_values("ts").to_csv(OUT / "sample_sales.csv", index=False)
    pd.DataFrame(listings).sort_values("listed_at").to_csv(OUT / "sample_listings.csv", index=False)
    truth["lemon_listing_ids"] = lemons
    truth["lemon_penalty"] = 0.5
    truth["gram_usd"] = dict(zip(days.strftime("%Y-%m-%d"), gram.round(4)))
    (OUT / "sample_truth.json").write_text(json.dumps(truth, indent=1))
    print(len(sales), "sales;", len(listings), "listings")


if __name__ == "__main__":
    main()
