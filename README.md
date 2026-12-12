# Gift pricing course

A personal study site for **pricing and trading thin digital markets** (Telegram gifts): lessons, check questions with misconception feedback, spaced review, closed-book self-tests, and Python labs that run in the browser (Pyodide). Built for the 3-week winter sprint: Modules 1–4 and 8 of a 9-module self-study course.

- **Sandbox half:** every lab runs on a synthetic market (`data/sample_*.csv`) whose true prices are known, so checks can tell you whether a method recovered the truth.
- **Real half:** import your own logger CSVs on the Data page. They're stored only in your browser (IndexedDB) and never uploaded.

## Run locally

No build step. Any static server works:

```sh
python -m http.server 8000   # then open http://localhost:8000
```

Python loads Pyodide 314.0.8 from jsDelivr on first run (~30 MB, then cached). To work fully offline, unpack the [Pyodide release](https://github.com/pyodide/pyodide/releases/tag/314.0.8) into `vendor/pyodide/` (git-ignored); the site prefers a local copy when it exists.

## Content

Content follows Open StudyQuest's D5 layout (one folder per skill) so it can be ported later:

```text
content/gifts-pricing/course.yaml     modules, sprint plan, self-tests, site text
content/gifts-pricing/<skill-id>/
  skill.yaml     id, title, minutes, prereqs, sources
  lesson.md      intuition → formula → worked example → "how is this useful?"
  items.yaml     check questions; answer specs + misconceptions with feedback
  generator.js   seeded question variants (optional)
  lab.yaml       predict prompt, starter, check, solution, debrief
```

After editing content:

```sh
python tools/build_content.py      # validates and writes content/bundle.json
python tools/test_labs.py          # every solution must pass its checks; every starter must run
python tools/make_sample_data.py   # only if you change the synthetic market
```

CI runs the first two on every push. See [PORTING.md](PORTING.md) for differences from the StudyQuest format.

## License

Code Apache-2.0, content CC BY 4.0 (see LICENSE). Vendored: marked (MIT), KaTeX (MIT). Not financial advice.
