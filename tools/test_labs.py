"""Run every lab's solution and checks, and every Workbench experiment, in CPython.

Every solution must pass all its checks; every starter must run without crashing
(its checks may fail, since the TODOs are blank). Every experiment must run with its
default slider values and with every slider at its minimum and at its maximum, and
each choice option, without crashing and fast enough for the browser.
    python tools/test_labs.py [skill-id or experiment-id ...]
"""
import contextlib
import io
import json
import sys
import time
import traceback
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "data"
sys.path.insert(0, str(ROOT / "py"))
import labkit  # noqa: E402

# Pyodide runs roughly 2-3x slower than CPython; keep each slider rerun snappy there.
MAX_SECONDS = 2.0


def base_ns():
    sales = pd.read_csv(D / "sample_sales.csv", parse_dates=["ts"])
    listings = pd.read_csv(D / "sample_listings.csv")
    for c in ("listed_at", "sold_at"):
        listings[c] = pd.to_datetime(listings[c], errors="coerce")
    truth = json.loads((D / "sample_truth.json").read_text())
    ns = dict(np=np, pd=pd, plt=plt, FEE=0.02, DATASET="sample", sales=sales, listings=listings, truth=truth)
    ns.update({k: getattr(labkit, k) for k in labkit.__all__})
    return ns


def run(code, check, base, values=None):
    ns = {"__name__": "__main__"}
    for k, v in base.items():
        ns[k] = v.copy() if isinstance(v, pd.DataFrame) else v
    results = []

    def chk(cond, msg):
        results.append((bool(cond), msg))

    ns["check"] = chk
    out = io.StringIO()
    err = None
    labkit._begin(values)
    with contextlib.redirect_stdout(out):
        try:
            exec(compile(code, "<lab>", "exec"), ns)
            exec(compile(check, "<check>", "exec"), ns)
        except Exception:
            err = traceback.format_exc(limit=3)
    plt.close("all")
    return results, err, out.getvalue()


def test_experiment(e, base):
    """Defaults, then all sliders at min, all at max, then each choice option. Returns error count."""
    _, err, _ = run(e["code"], "", base)
    if err:
        print(f"FAIL {e['id']}: crashes with default values\n{err}")
        return 1
    specs = list(labkit._specs)
    combos = [{s["name"]: s["lo"] for s in specs if s["kind"] == "range"},
              {s["name"]: s["hi"] for s in specs if s["kind"] == "range"}]
    for s in specs:
        if s["kind"] == "choice":
            combos += [{s["name"]: o} for o in s["options"]]
    worst, bad = 0.0, 0
    for values in [{}] + combos:
        t0 = time.perf_counter()
        _, err, _ = run(e["code"], "", base, values)
        worst = max(worst, time.perf_counter() - t0)
        if err:
            bad += 1
            print(f"FAIL {e['id']} with {values}:\n{err}")
    if not specs:
        bad += 1
        print(f"FAIL {e['id']}: no param()/choose() controls")
    if worst > MAX_SECONDS:
        bad += 1
        print(f"FAIL {e['id']}: slowest run {worst:.1f}s (limit {MAX_SECONDS}s)")
    if not bad:
        print(f"OK   {e['id']}: {len(specs)} controls, {len(combos) + 1} settings, slowest {worst:.2f}s")
    return bad


def main():
    import yaml
    labs = {p.parent.name: yaml.safe_load(p.read_text()) for p in sorted((ROOT / "content").glob("*/*/lab.yaml"))}
    exps = [yaml.safe_load(p.read_text()) for p in sorted((ROOT / "content").glob("*/workbench/*.yaml"))]
    only = set(sys.argv[1:])
    base = base_ns()
    bad = 0
    for e in exps:
        if not only or e["id"] in only:
            bad += test_experiment(e, base)
    for sid, lab in labs.items():
        if only and sid not in only:
            continue
        res, err, out = run(lab["solution"], lab["check"], base)
        ok = err is None and res and all(r for r, _ in res)
        sres, serr, _ = run(lab["starter"], lab["check"], base)
        starter_note = "starter CRASH" if serr else f"starter {sum(r for r, _ in sres)}/{len(sres)}"
        print(f"{'OK  ' if ok else 'FAIL'} {sid}: solution {sum(r for r, _ in res)}/{len(res)} checks, {starter_note}")
        if not ok:
            bad += 1
            print(out[-1500:])
            if err:
                print(err)
            for r, m in res:
                if not r:
                    print("   failed:", m)
        if serr:
            bad += 1
            print("   starter error:", serr.strip().splitlines()[-1])
        if sres and all(r for r, _ in sres):
            print("   warning: the untouched starter already passes every check")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
