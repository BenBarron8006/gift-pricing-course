# Porting to Open StudyQuest

This site uses StudyQuest's D5 content layout (section 4) but is a personal, adult-learner prototype. It is **not** kid-first and does not follow StudyQuest's offline/no-server rules for minors.

Differences to resolve when porting:

| Here | D5 | Port step |
|---|---|---|
| `generator.js` (plain JS, no build) | `generator.ts`, seeded, answer-first | Rename to `.ts`, add types; generators already compute the answer first |
| Answer spec and misconceptions inline in `items.yaml` | `answer.yaml` + `misconceptions.ts` | Split; misconceptions here are numeric "wrong answer → feedback" pairs, not buggy-rule functions |
| `explain` items (self-graded free response) | not specified | Keep as a new item kind or drop for the kids' course |
| `lab.yaml` (Pyodide labs with checks) | not specified | New skill kind; needs D5's CI to run `tools/test_labs.py` |
| No `snapshots/` | 20–50 approved variants | Generate from `generator.js` with fixed seeds |
| No property tests over 5,000 seeds | required | Add: answer differs from every misconception for all seeds |
| No standards codes | stored as codes | n/a (no K-12 standard for this course) |
