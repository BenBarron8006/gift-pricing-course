# Gift pricing course

A personal study site for **pricing and trading thin digital markets** (Telegram gifts): lessons, check questions with misconception feedback, spaced review, closed-book self-tests, and Python labs that run in the browser (Pyodide). Built for the 3-week winter sprint: Modules 1–4 and 8 of a 9-module self-study course, plus Module 0, the Python the labs use, for someone new to Python.

- **Sandbox half:** every lab runs on a synthetic market (`data/sample_*.csv`) whose true prices are known, so checks can tell you whether a method recovered the truth.
- **Real half:** import your own logger CSVs on the Data page. They're stored only in your browser (IndexedDB) and never uploaded.

## Install as a desktop app (Windows)

Paste this into PowerShell once:

```powershell
irm https://raw.githubusercontent.com/BenBarron8006/gift-pricing-course/main/install.ps1 | iex
```

It installs Claude Code if needed, copies the course to `%LOCALAPPDATA%\GiftPricingCourse`, and adds a **Gift Pricing Course** icon to the desktop and Start menu. The icon opens the course in its own window (Edge or Chrome app mode) with the Claude tutor working, and nothing else to keep open. It updates itself from GitHub when opened and stops when you close the window. Your progress is stored in that window's browser profile; use Data → Export/Import to move it.

## Run locally

No build step. Any static server works:

```sh
python -m http.server 8000   # then open http://localhost:8000
```

Python loads Pyodide 314.0.8 from jsDelivr on first run (~30 MB, then cached). To work fully offline, unpack the [Pyodide release](https://github.com/pyodide/pyodide/releases/tag/314.0.8) into `vendor/pyodide/` (git-ignored); the site prefers a local copy when it exists.

## Workbench

A place to build and test algorithms for intuition (`#/lab`). Two parts:

- **Experiments** (`content/gifts-pricing/workbench/*.yaml`): 14 phenomena tied to lessons, such as the √n rule, survivorship in the order book, CI vs PI, bootstrap failure on the max, conformal coverage under drift, ridge shrinkage, CV leakage, partial pooling, Metropolis step size, the best of many zero-edge backtests, and a pricer race. Each has a prediction prompt, editable code, sliders, "try this" prompts and an explanation that opens after the first run.
- **My algorithms**: your own files, saved in the browser (and in the progress export). "Copy to my algorithms" forks an experiment. The old Sandbox lives on as the "Scratch" file.

Code gets sliders by calling `param(name, default, lo, hi, step)` or `choose(name, default, options)`; moving one reruns the code with a fresh namespace. Helpers live in `py/labkit.py` (plain numpy/pandas, readable): `simulate_market()` (fake collection with known true prices, drift, volatility, shocks, heavy tails), `repeat()` (Monte Carlo), `walk_forward()`, `score()` and `scoreboard()` (test a `pricer(history, today) -> (point, lo, hi)` on unseen days). `tools/test_labs.py` runs every experiment at its defaults, with all sliders at min and at max, and with each dropdown option, and fails if any run crashes or takes over 2 s.

## AI tutor

Every lesson and the Workbench have an **Ask the tutor** button. The tutor only sees the current page: lesson text, check questions, lab intro, your prediction, your code, the last output and check results (and the solution, once you've opened it). It picks one of two backends.

**Claude through your subscription (recommended).** Needs [Claude Code](https://code.claude.com) installed and signed in (`claude` on your PATH). In the course folder run:

```sh
python tools/tutor_bridge.py     # then open http://localhost:8000
```

On Windows you can double-click `start-tutor.bat` instead; it opens the browser too. The tutor works only while that window is open.

This serves the site and answers each question with `claude -p` (Sonnet or Haiku, your choice in the panel), so it counts against your Claude plan's usage, not an API bill. It strips `ANTHROPIC_API_KEY` so it can't fall back to a paid key, and gives Claude no tools and an empty folder. It listens on 127.0.0.1 only and refuses requests from other sites. The public GitHub Pages copy can't reach it, so use the localhost URL when you want Claude.

**Small model on your own GPU (fallback).** Anywhere else, the tutor offers Qwen3.5 4B or 2B through [WebLLM](https://github.com/mlc-ai/web-llm) (vendored in `vendor/web-llm.mjs`). It's free and fully offline after a one-time download of 1.3 to 2.5 GB. It needs WebGPU and a strong GPU, though: on laptops with integrated graphics it is slow and can bog down the whole machine.

## Code explanations

Every lab, solution and Workbench page has an **Explain code** button. It shows the code with each name, keyword and symbol clickable: libraries, functions and methods come from `content/glossary.yaml` (plain-English notes), and your own variables show the lines where they're set. Clicking a line number asks the tutor to explain that line piece by piece.

## Walkthroughs

Labs and Workbench experiments have a **Walk me through it** button. It shows the code a few lines at a time with a plain-English explanation of each step, runs everything up to that step, and shows what each new name holds afterwards ("What this step made"). TODO steps open in an editor so you can fill them in right there, with an optional "Show the answer for this step"; later steps use your version, and **Copy my walkthrough code into the editor** moves it into the lab. Your own Workbench files get the same view, split automatically at blank lines, without written explanations.

Written walkthroughs live in the YAML as `walkthrough:` (a list of `lines`, `text` and optional `hint`). The build checks that the steps cover the code exactly, that each step is complete Python on its own, and that no picture is split across steps.

## Content

Content follows Open StudyQuest's D5 layout (one folder per skill) so it can be ported later:

```text
content/gifts-pricing/course.yaml     modules, sprint plan, self-tests, site text
content/gifts-pricing/<skill-id>/
  skill.yaml     id, title, minutes, prereqs, sources
  lesson.md      intuition → formula → worked example → "how is this useful?"
  items.yaml     check questions; answer specs + misconceptions with feedback
  generator.js   seeded question variants (optional)
  lab.yaml       predict prompt, starter, check, solution, debrief, walkthrough
content/gifts-pricing/workbench/NN-<id>.yaml   Workbench experiments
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
