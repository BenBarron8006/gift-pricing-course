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

## Local AI tutor

Every lesson and the Sandbox have an **Ask the tutor** button. It runs a small open model (Qwen3.5 4B, or 2B for iPad/phone) on your own GPU through [WebLLM](https://github.com/mlc-ai/web-llm) (vendored in `vendor/web-llm.mjs`). Free, no account, no API key, and your questions never leave the device.

- It only sees the current page: lesson text, check questions, lab intro, your prediction, your code, the last output and check results (and the solution, once you've opened it).
- Needs WebGPU: Chrome or Edge on Windows/Mac, Safari 26+ on iPad/iPhone. The 4B model needs about 4 GB of GPU or shared memory.
- First load downloads the model once from Hugging Face (about 2.5 GB for 4B, 1.3 GB for 2B) into the browser cache.
- It's a small model: good for "explain this line" and "why does this work", weaker at long algebra. Check its numbers in the lab.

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

Code Apache-2.0, content CC BY 4.0 (see LICENSE). Vendored: marked (MIT), KaTeX (MIT), WebLLM (Apache-2.0). Not financial advice.
