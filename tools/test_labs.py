"""Run every lab's solution and checks against the sample data in CPython.

Every solution must pass all its checks; every starter must run without crashing
(its checks may fail, since the TODOs are blank).   python tools/test_labs.py [skill-id ...]
"""
import contextlib
import io
import json
import sys
import traceback
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "data"


def base_ns():
    sales = pd.read_csv(D / "sample_sales.csv", parse_dates=["ts"])
    listings = pd.read_csv(D / "sample_listings.csv")
    for c in ("listed_at", "sold_at"):
        listings[c] = pd.to_datetime(listings[c], errors="coerce")
    truth = json.loads((D / "sample_truth.json").read_text())
    return dict(np=np, pd=pd, plt=plt, FEE=0.02, DATASET="sample", sales=sales, listings=listings, truth=truth)


def run(code, check, base):
    ns = {"__name__": "__main__"}
    for k, v in base.items():
        ns[k] = v.copy() if isinstance(v, pd.DataFrame) else v
    results = []

    def chk(cond, msg):
        results.append((bool(cond), msg))

    ns["check"] = chk
    out = io.StringIO()
    err = None
    with contextlib.redirect_stdout(out):
        try:
            exec(compile(code, "<lab>", "exec"), ns)
            exec(compile(check, "<check>", "exec"), ns)
        except Exception:
            err = traceback.format_exc(limit=3)
    plt.close("all")
    return results, err, out.getvalue()


def main():
    import yaml
    labs = {p.parent.name: yaml.safe_load(p.read_text()) for p in sorted((ROOT / "content").glob("*/*/lab.yaml"))}
    only = set(sys.argv[1:])
    base = base_ns()
    bad = 0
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
