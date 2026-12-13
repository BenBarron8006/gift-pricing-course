## Why this comes first

Every model in this course is only as good as its history, and history can't be recovered later. So day 1 is about getting a logger running and understanding exactly what it does and doesn't see.

## What an item is

An upgraded gift is a TON NFT with three attributes, each with a rarity shown in per mille (‰, per 1,000 items):

- **model** (specific to the collection, e.g. 1.2‰ means 12 in 10,000 have it),
- **backdrop**,
- **symbol**,

plus a **mint number**. Price tends to follow the rarest attribute, and low mint numbers carry a premium. Your whole course is about turning those attributes into a price with an honest error bar.

## A listing is not a sale

This is the single most important data fact in the course.

| You see | What it is | What it tells you |
|---|---|---|
| A **listing** | An ask: what a seller hopes to get | An upper-ish bound on value, contaminated by optimism |
| A **sale** | A price someone actually paid | What the market clears at |
| A listing that **disappears** | Sold, delisted, *or* moved to another venue | Nothing for sure, unless you can see the sale |

**Keycap analogy.** On r/mechmarket, the asks you see on a Tuesday are mostly the overpriced sets nobody bought. The fairly priced ones sold Sunday night within an hour. A snapshot of "what's for sale" is a sample of the *leftovers*.

That gives three biases you'll meet again and again:

1. **Survivorship.** Cheap listings sell fast and vanish, so any snapshot over-represents overpriced ones.
2. **Sniping.** Truly underpriced listings get bought by bots within seconds or minutes. An hourly logger never sees most of them. (This matters a lot in Module 8.)
3. **Duplicates.** The same gift relisted, or listed on several venues, shows up many times.

## Where data comes from (checked Dec 11, 2026; re-check before you build)

- **Telegram's official API** (`payments.getResaleStarGifts`) returns *current listings*, filterable by attribute. It works from a **user account only** (not a bot) and has **no sales history**.
- **Onchain:** since Nov 26, 2026, Telegram's own gift trades settle on TON, so those sales are public onchain.
- **Third-party trackers and venue wrappers** exist, some needing your Telegram session token.

> **Watch out:** automating your user account through unofficial clients can get it restricted, and a session token is the keys to your account. Keep every logger **read-only** and rate-limited, and never paste your session token into someone else's tool or mini-app.

## Logger design: two jobs, two speeds

Point 2 above says an hourly logger misses the best deals. So why log hourly? Because there are two different jobs, and only one of them needs speed.

**Job 1: learn what things are worth (Modules 1–4). Hourly is enough.** A price model needs many listings and sales of ordinary items, and ordinary items sit for hours or days. Missing a listing that lived 3 minutes costs you almost nothing here, because its *sale* still shows up in the sales feed. Hourly also keeps the request rate low and safe for your account.

- Every hour, for 3–5 collections, save **every** listing you see with a timestamp: listing id (or gift id + venue), price, model, backdrop, symbol, their rarities, mint, venue.
- Keep raw snapshots as they are. Build the clean `listings.csv` (one row per listing, with `listed_at` and `sold_at`) from them in a separate step, so a bug in cleaning never destroys data.
- Separately collect **sales** wherever you can see them (onchain or a tracker), into `sales.csv`. Sales your logger never saw listed are a direct measure of its blind spot.
- Record Gram/USD each hour too: your dollar P&L depends on it.

**Job 2: catch deals (paper trading, Module 8). Needs to be fast.** You can only buy what is still listed when you look, so here the polling delay *is* the strategy. Don't speed up the whole logger. Add a small **deal watcher** later: every 1–5 minutes, fetch only the newest or cheapest few listings of the collections you trade, score them with the model from Job 1, and log what you'd buy. That's a handful of requests, not a full snapshot. Even then, bots watching in real time beat you to the most obvious bargains, so Module 8 measures how much edge survives your delay.

You don't need the deal watcher until Module 8. Start Job 1 on day 1, since history can't be backfilled.

The CSV format the site imports is on the **Data** page.

## How is this useful?

Every time a later model looks too good, the first question will be "is this a listing artifact?" Knowing exactly what your logger can and can't see is how you answer it.
