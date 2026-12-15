"""Validate the course content and compile it into content/bundle.json.

Layout (follows StudyQuest D5 section 4: one folder per skill):

  content/<course>/course.yaml          modules, sprint plan, self-tests, site text
  content/<course>/<skill-id>/
      skill.yaml      id, title, est_minutes, prereqs, sources
      lesson.md       explanation + worked examples
      items.yaml      check questions; answer specs and misconceptions inline
      lab.yaml        predict prompt, starter, check, solution, debrief (optional)
      generator.js    seeded question generators referenced from items.yaml (optional)
  content/<course>/workbench/NN-<id>.yaml  Workbench experiments: id, title, skill, question,
                                            predict, code (uses param()/choose()), try, notice

Run:  python tools/build_content.py [course-id]
"""
import ast
import json
import re
import sys
import textwrap
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
TYPES = {"numeric", "choice", "explain"}


def fail(msg):
    print("ERROR:", msg)
    sys.exit(1)


def load_yaml(p):
    with open(p, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def check_item(it, where):
    if "id" not in it:
        fail(f"{where}: item without id")
    if it.get("generator"):
        return
    t = it.get("type")
    if t not in TYPES:
        fail(f"{where} {it['id']}: type must be one of {TYPES}")
    if not it.get("prompt"):
        fail(f"{where} {it['id']}: missing prompt")
    if t == "numeric":
        a = it.get("answer") or {}
        if "value" not in a:
            fail(f"{where} {it['id']}: numeric item needs answer.value")
        tol = a.get("tol", abs(a["value"]) * a.get("rel", 0.01))
        for m in a.get("misconceptions", []):
            if abs(m["value"] - a["value"]) <= tol:
                fail(f"{where} {it['id']}: misconception {m['value']} is inside the answer tolerance")
            if not m.get("feedback"):
                fail(f"{where} {it['id']}: misconception without feedback")
    if t == "choice":
        ch = it.get("choices") or []
        if sum(1 for c in ch if c.get("correct")) != 1:
            fail(f"{where} {it['id']}: choice item needs exactly one correct choice")
        for c in ch:
            if not c.get("correct") and not c.get("feedback"):
                fail(f"{where} {it['id']}: wrong choice '{c['text'][:30]}' needs feedback")
    if t == "explain" and not it.get("model_answer"):
        fail(f"{where} {it['id']}: explain item needs model_answer")


def check_walkthrough(steps, code, where):
    """Steps cover the code exactly, in order: their `lines` add up to the code's line count."""
    if steps is None:
        return
    n_lines = len(code.rstrip("\n").split("\n"))
    total = 0
    for i, st in enumerate(steps):
        if not isinstance(st.get("lines"), int) or st["lines"] < 1 or not st.get("text"):
            fail(f"{where}: walkthrough step {i + 1} needs lines (a positive number) and text")
        total += st["lines"]
    if total != n_lines:
        fail(f"{where}: walkthrough steps cover {total} lines but the code has {n_lines}")
    # Each step runs on its own (after the earlier steps), so it must be complete Python,
    # and a picture can't be split across steps: earlier steps' figures are closed first.
    lines, start = code.rstrip("\n").split("\n"), 0
    draw = re.compile(r"plt\.(subplots|figure|hist|plot|scatter|bar|loglog|semilogy|imshow|fill_between|axvline|axhline|step|errorbar)\(")
    for i, st in enumerate(steps):
        chunk = "\n".join(lines[start:start + st["lines"]])
        start += st["lines"]
        try:
            ast.parse(textwrap.dedent(chunk) if chunk.strip() else "pass")
        except SyntaxError as e:
            fail(f"{where}: walkthrough step {i + 1} isn't complete Python on its own ({e.msg}, line {start - st['lines'] + (e.lineno or 1)}). Move its boundary out of the indented block.")
        if chunk[:1] in (" ", "\t"):
            fail(f"{where}: walkthrough step {i + 1} starts inside an indented block")
        uses_plot = re.search(r"\baxes\b|\bax\b|\bfig\b|plt\.(show|legend|xlabel|ylabel|title|yscale|xscale|ylim|xlim)\(", chunk)
        if uses_plot and not draw.search(chunk) and "subplots" not in chunk:
            fail(f"{where}: walkthrough step {i + 1} finishes a picture started in an earlier step; keep a picture's lines in one step")
        if re.search(r"\baxes\b|\bax\b", chunk) and "subplots" not in chunk:
            fail(f"{where}: walkthrough step {i + 1} uses axes made in an earlier step; keep a picture's lines in one step")


def main():
    course_id = sys.argv[1] if len(sys.argv) > 1 else "gifts-pricing"
    cdir = ROOT / "content" / course_id
    course = load_yaml(cdir / "course.yaml")
    course["course_id"] = course_id
    skills, seen_items = {}, set()
    for m in course["modules"]:
        for q in m.get("selftest", []):
            if not q.get("prompt") or not q.get("model_answer"):
                fail(f"module {m['id']}: self-test question needs prompt and model_answer")
        for sid in m["skills"]:
            sd = cdir / sid
            if not sd.is_dir():
                fail(f"module {m['id']}: no folder for skill {sid}")
            meta = load_yaml(sd / "skill.yaml")
            if meta.get("id") != sid:
                fail(f"{sid}: skill.yaml id mismatch")
            meta["lesson"] = (sd / "lesson.md").read_text(encoding="utf-8")
            items = load_yaml(sd / "items.yaml").get("items", []) if (sd / "items.yaml").exists() else []
            for it in items:
                check_item(it, sid)
                if it["id"] in seen_items:
                    fail(f"duplicate item id {it['id']}")
                seen_items.add(it["id"])
                if it.get("generator"):
                    gp = sd / it["generator"]
                    if not gp.exists():
                        fail(f"{sid}: missing {it['generator']}")
                    it["generator"] = str(gp.relative_to(ROOT)).replace("\\", "/")
            meta["items"] = items
            if (sd / "lab.yaml").exists():
                lab = load_yaml(sd / "lab.yaml")
                for k in ("title", "predict", "starter", "check", "solution"):
                    if not lab.get(k):
                        fail(f"{sid}: lab.yaml missing {k}")
                check_walkthrough(lab.get("walkthrough"), lab["starter"], f"{sid}/lab.yaml")
                meta["lab"] = lab
            for p in meta.get("prereqs", []):
                if p not in skills:
                    fail(f"{sid}: prereq {p} must come earlier in the course")
            skills[sid] = meta
    course["skills"] = skills
    exps, seen_exp = [], set()
    for ep in sorted((cdir / "workbench").glob("*.yaml")):
        e = load_yaml(ep)
        for k in ("id", "title", "question", "predict", "code"):
            if not e.get(k):
                fail(f"workbench/{ep.name}: missing {k}")
        if e["id"] in seen_exp:
            fail(f"workbench/{ep.name}: duplicate id {e['id']}")
        if e.get("skill") and e["skill"] not in skills:
            fail(f"workbench/{ep.name}: unknown skill {e['skill']}")
        check_walkthrough(e.get("walkthrough"), e["code"], f"workbench/{ep.name}")
        seen_exp.add(e["id"])
        exps.append(e)
    course["experiments"] = exps
    gloss = load_yaml(ROOT / "content" / "glossary.yaml")
    for k, v in gloss.items():
        if v.get("kind") not in ("syntax", "builtin", "library", "function", "method", "data") or not v.get("text"):
            fail(f"glossary {k!r}: needs a valid kind and text")
    course["glossary"] = gloss
    out = ROOT / "content" / "bundle.json"
    out.write_text(json.dumps(course, ensure_ascii=False, indent=1), encoding="utf-8")
    n_items = sum(len(s["items"]) for s in skills.values())
    n_labs = sum(1 for s in skills.values() if "lab" in s)
    print(f"OK: {len(course['modules'])} modules, {len(skills)} skills, {n_items} items, {n_labs} labs, {len(exps)} experiments, {len(gloss)} glossary terms -> {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
