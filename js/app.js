import { render, inline } from "./md.js";
import * as store from "./store.js";
import * as py from "./py.js";
import { renderItem, materialize } from "./quiz.js";
import * as tutor from "./tutor.js";
import { mountExplain } from "./explain.js";

const $ = (sel, el = document) => el.querySelector(sel);
const main = $("#main");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let C = null; // course bundle
const skillById = {};
const moduleById = {};
const itemById = {};

const REQUIRED = {
  sales: ["ts", "collection", "model", "backdrop", "symbol", "price_gram"],
  listings: ["listed_at", "collection", "model", "backdrop", "symbol", "list_price_gram"],
};

// When served by tools/tutor_bridge.py (the desktop app), tell it the window is still open.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  setInterval(() => fetch("/api/ping", { cache: "no-store" }).catch(() => {}), 30000);
}

async function boot() {
  C = await fetch("content/bundle.json").then((r) => r.json());
  for (const m of C.modules) {
    moduleById[m.id] = m;
    for (const sid of m.skills) {
      const s = C.skills[sid];
      s.module = m.id;
      skillById[sid] = s;
      for (const it of s.items) itemById[it.id] = { ...it, skill: sid };
    }
  }
  py.onStatus((t) => {
    const el = $("#pystatus");
    el.textContent = t;
    el.hidden = !t;
  });
  window.addEventListener("hashchange", route);
  route();
}

// ---------------- helpers ----------------
function skillDone(id) { return !!store.get().skills[id]?.done; }

function moduleProgress(m) {
  const done = m.skills.filter(skillDone).length;
  return { done, total: m.skills.length };
}

function sprintDay() {
  const sd = store.get().startDate;
  if (!sd) return null;
  const ms = new Date(store.today() + "T12:00:00") - new Date(sd + "T12:00:00");
  return Math.floor(ms / 86400000) + 1;
}

function nextSkill() {
  for (const m of C.modules) for (const s of m.skills) if (!skillDone(s)) return skillById[s];
  return null;
}

function bar(done, total) {
  const pct = total ? Math.round((100 * done) / total) : 0;
  return `<div class="bar"><span style="width:${pct}%"></span></div>`;
}

function setTitle(t) { document.title = t ? `${t} · Gift pricing course` : "Gift pricing course"; }

function nav(active) {
  document.querySelectorAll("header nav a").forEach((a) =>
    a.classList.toggle("active", a.dataset.nav === active));
}

// ---------------- router ----------------
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  const [view, arg] = h.split("/");
  window.scrollTo(0, 0);
  tutor.setContext(null, null);
  if (view === "m" && moduleById[arg]) return viewModule(moduleById[arg]);
  if (view === "s" && skillById[arg]) return viewSkill(skillById[arg]);
  if (view === "review") return viewReview();
  if (view === "test" && moduleById[arg]) return viewSelfTest(moduleById[arg]);
  if (view === "sandbox") return viewSandbox();
  if (view === "data") return viewData();
  if (view === "start") return viewStart();
  return viewHome();
}

// ---------------- home ----------------
function viewHome() {
  setTitle("");
  nav("home");
  const day = sprintDay();
  const due = store.dueItems().length;
  const nxt = nextSkill();
  const plan = C.sprint.find((p) => day && day >= p.from && day <= p.to);
  const ds = store.get().dataset;
  main.innerHTML = `
    <section class="hero">
      <h1>${esc(C.title)}</h1>
      <p class="muted">${inline(C.subtitle)}</p>
    </section>
    <section class="cards">
      <div class="card">
        <h3>Sprint</h3>
        ${day ? `<p class="big">Day ${Math.min(day, 21)} of 21</p>
          <p>${plan ? `<strong>${esc(plan.label)}</strong>: ${inline(plan.goal)}` : day > 21 ? "Sprint finished. Spring modules run at ~3 h/week." : ""}</p>`
        : `<p>Not started. The plan is 21 days at about 4 h/day, 6 days a week.</p>
          <label>Start date <input type="date" id="sd" value="${store.today()}"></label>
          <button class="primary" id="start">Start sprint</button>`}
      </div>
      <div class="card">
        <h3>Next up</h3>
        ${nxt ? `<p><a href="#/s/${nxt.id}">${esc(nxt.title)}</a></p><p class="muted">Module ${esc(moduleById[nxt.module].num)} · ~${nxt.est_minutes} min</p>`
        : "<p>Every sprint skill is done. Take the review test.</p>"}
      </div>
      <div class="card">
        <h3>Review</h3>
        <p class="big">${due}</p><p>question${due === 1 ? "" : "s"} due. <a href="#/review">Review now</a></p>
      </div>
      <div class="card">
        <h3>Data</h3>
        <p>Labs use <strong>${ds === "sample" ? "the synthetic sample market" : "your own data"}</strong>.</p>
        <p><a href="#/data">Change or import</a></p>
      </div>
    </section>
    <p><a href="#/start">How this site works</a>${C.course_doc ? ` · <a href="${esc(C.course_doc)}" target="_blank" rel="noopener">Course doc</a>` : ""}</p>
    <h2>Modules</h2>
    <div class="modules">
      ${C.modules.map((m) => {
        const p = moduleProgress(m);
        const tests = store.get().selftests[m.id] || [];
        const best = tests.length ? Math.max(...tests.map((t) => t.score / t.total)) : null;
        return `<a class="module" href="#/m/${m.id}">
          <div class="mnum">${esc(m.num)}</div>
          <div class="mbody"><strong>${esc(m.title)}</strong>
            <div class="muted">Sprint days ${esc(m.days)} · ${p.done}/${p.total} skills${best != null ? ` · self-test best ${Math.round(best * 100)}%` : ""}</div>
            ${bar(p.done, p.total)}</div></a>`;
      }).join("")}
    </div>
    <h2>Sprint plan</h2>
    <table class="plan"><tr><th>Days</th><th>Block</th><th>Done when</th></tr>
      ${C.sprint.map((p) => `<tr class="${plan === p ? "now" : ""}"><td>${p.from}–${p.to}</td><td>${esc(p.label)}</td><td>${inline(p.goal)}</td></tr>`).join("")}
    </table>
    <p class="muted">Day 7, 14 and 21 are light: a 30-minute mixed review and nothing else.</p>`;
  $("#start")?.addEventListener("click", () => {
    store.save((s) => { s.startDate = $("#sd").value || store.today(); });
    viewHome();
  });
}

function viewStart() {
  setTitle("How this works");
  nav("home");
  main.innerHTML = `<article class="lesson">${render(C.start_here)}</article>`;
}

// ---------------- module ----------------
function viewModule(m) {
  setTitle(m.title);
  nav("home");
  const tests = store.get().selftests[m.id] || [];
  main.innerHTML = `
    <p class="crumbs"><a href="#/">Home</a> › Module ${esc(m.num)}</p>
    <h1>Module ${esc(m.num)}. ${esc(m.title)}</h1>
    <p class="muted">Sprint days ${esc(m.days)}</p>
    <div class="lesson">${render(m.intro)}</div>
    <h2>Skills</h2>
    <ol class="skills">
      ${m.skills.map((sid) => {
        const s = skillById[sid];
        const st = store.get().skills[sid] || {};
        return `<li class="${st.done ? "done" : ""}"><a href="#/s/${sid}">${esc(s.title)}</a>
          <span class="muted">~${s.est_minutes} min${st.labPassed ? " · lab passed" : ""}${st.done ? " · done" : ""}</span></li>`;
      }).join("")}
    </ol>
    <h2>Read and watch (the "Learn" block)</h2>
    <div class="lesson">${render(m.learn)}</div>
    <h2>Milestone on real data</h2>
    <div class="lesson">${render(m.milestone)}</div>
    <h2>Self-test</h2>
    <p>Closed book. ${m.selftest.length} questions from the course doc plus 2 from earlier modules. Move on at about 80%.</p>
    ${tests.length ? `<p class="muted">Past attempts: ${tests.map((t) => `${t.score}/${t.total} (${t.at})`).join(", ")}</p>` : ""}
    <p><a class="button primary" href="#/test/${m.id}">Take the self-test</a></p>`;
}

// ---------------- skill ----------------
function editor(textarea, onRun) {
  textarea.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value } = textarea;
      textarea.value = value.slice(0, a) + "    " + value.slice(b);
      textarea.selectionStart = textarea.selectionEnd = a + 4;
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onRun();
    }
  });
  const fit = () => { textarea.style.height = "auto"; textarea.style.height = Math.max(160, textarea.scrollHeight + 4) + "px"; };
  textarea.addEventListener("input", fit);
  requestAnimationFrame(fit);
}

// Toggle between editing the code and the clickable "explain" view of it.
function explainToggle(code) {
  const btn = $("#explain");
  const view = $("#xview");
  btn.addEventListener("click", () => {
    const on = view.hidden;
    if (on) mountExplain(view, code.value, { glossary: C.glossary, ask: tutor.askAbout });
    view.hidden = !on;
    code.hidden = on;
    btn.textContent = on ? "Back to editing" : "Explain code";
    btn.classList.toggle("primary", on);
  });
}

async function runInto(out, code, opts = {}) {
  out.innerHTML = "";
  out.classList.add("running");
  const pre = document.createElement("pre");
  out.appendChild(pre);
  const res = await py.run(code, {
    ...opts,
    onText: (t, kind) => {
      const span = document.createElement("span");
      if (kind === "stderr") span.className = "err";
      span.textContent = t;
      pre.appendChild(span);
    },
    onImage: (png) => {
      const img = document.createElement("img");
      img.src = "data:image/png;base64," + png;
      out.appendChild(img);
    },
  });
  out.classList.remove("running");
  if (res.error) {
    const e = document.createElement("pre");
    e.className = "err";
    e.textContent = res.error;
    out.appendChild(e);
  }
  if (!pre.textContent && !res.error && !out.querySelector("img")) pre.textContent = "(no output)";
  return res;
}

// What the tutor sees on a skill page: the lesson, the checks, and the live state of the lab.
function itemText(it) {
  let t = `- Q: ${it.prompt}`;
  if (it.type === "choice") {
    t += "\n" + it.choices.map((c) => `  - ${c.correct ? "[correct] " : ""}${c.text}`).join("\n");
  } else if (it.answer !== undefined) {
    t += `\n  Answer: ${typeof it.answer === "object" ? JSON.stringify(it.answer) : it.answer}`;
  }
  if (it.model_answer) t += `\n  Model answer: ${it.model_answer}`;
  if (it.explanation) t += `\n  Why: ${it.explanation}`;
  return t;
}
function skillContext(s, m) {
  const lab = s.lab;
  const parts = [`Module ${m.num}: ${m.title}\nSkill: ${s.title}\n\n## Lesson\n${s.lesson}`];
  if (s.items.length) parts.push(`## Check questions on this page (some use randomised numbers; the student's version may differ)\n${s.items.map(itemText).join("\n")}`);
  if (lab) {
    const out = $("#out")?.innerText.trim();
    const checks = $("#checks")?.innerText.trim();
    const solShown = $("#soldetails") && !$("#soldetails").hidden;
    parts.push(`## Lab: ${lab.title}\n${lab.intro || ""}\n\nPrediction prompt: ${lab.predict}\nStudent's prediction: ${$("#predict")?.value.trim() || "(none yet)"}`);
    parts.push("Data available in the lab: `sales` (ts, collection, model, backdrop, symbol, price_gram, ...), `listings` (listed_at, collection, model, backdrop, symbol, list_price_gram, ...), FEE = 0.02.");
    parts.push(`Student's current code:\n\`\`\`python\n${$("#code")?.value || lab.starter}\n\`\`\``);
    parts.push(out ? `Last run output (truncated):\n${out.slice(-2500)}` : "The student hasn't run the code yet.");
    if (checks) parts.push(`Lab checks result: ${checks}`);
    if (solShown) parts.push(`Reference solution (the student has opened it):\n\`\`\`python\n${lab.solution}\n\`\`\`\n${lab.debrief || ""}`);
    else parts.push("The student has not opened the reference solution. Don't write the full solution unless asked; hint toward it.");
  }
  return parts.join("\n\n");
}

function viewSkill(s) {
  setTitle(s.title);
  nav("home");
  const m = moduleById[s.module];
  const st = () => store.get().skills[s.id] || {};
  const idx = m.skills.indexOf(s.id);
  const next = m.skills[idx + 1] ? skillById[m.skills[idx + 1]] : null;
  const lab = s.lab;
  const usesTruth = lab && /\btruth\b/.test(lab.starter + (lab.check || ""));
  main.innerHTML = `
    <p class="crumbs"><a href="#/">Home</a> › <a href="#/m/${m.id}">Module ${esc(m.num)}</a> › ${esc(s.title)}</p>
    <h1>${esc(s.title)}</h1>
    <p class="muted">~${s.est_minutes} min${s.sources?.length ? " · Source: " + s.sources.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join(", ") : ""}</p>
    <article class="lesson">${render(s.lesson)}</article>
    ${s.items.length ? `<h2>Check yourself</h2><div class="items"></div>` : ""}
    ${lab ? `<h2>Lab: ${esc(lab.title)}</h2>
      <div class="lab">
        <div class="lesson">${render(lab.intro || "")}</div>
        ${usesTruth && store.get().dataset !== "sample" ? `<p class="warn">This lab checks your answer against the synthetic market's known truth, so switch to the sample data on the <a href="#/data">Data page</a> to run its checks.</p>` : ""}
        <label class="predict"><strong>Predict first.</strong> ${inline(lab.predict)}
          <textarea rows="2" id="predict" placeholder="Write your guess before you run anything.">${esc(store.get().predictions[s.id] || "")}</textarea></label>
        <textarea class="code" id="code" spellcheck="false">${esc(lab.starter)}</textarea>
        <div id="xview" hidden></div>
        <div class="row">
          <button class="primary" id="run">Run</button>
          <span class="muted">Ctrl/⌘ + Enter</span>
          <button class="ghost" id="explain" title="Click any part of the code to see what it means">Explain code</button>
          <button class="ghost" id="resetcode">Reset code</button>
          <button class="ghost" id="solution" hidden>Show solution</button>
        </div>
        <div class="out" id="out"></div>
        <div id="checks"></div>
        <details id="soldetails" hidden><summary>Solution</summary><div id="solx"></div>
          ${lab.debrief ? `<div class="lesson">${render(lab.debrief)}</div>` : ""}</details>
      </div>` : ""}
    <h2>Notes</h2>
    <p class="muted">Write what you learned in two or three sentences, in your own words.</p>
    <textarea id="notes" rows="3">${esc(store.get().notes[s.id] || "")}</textarea>
    <div class="row done-row">
      <button class="primary" id="done">${st().done ? "Done ✓ (click to undo)" : "Mark skill done"}</button>
      <span id="donehint" class="muted"></span>
      ${next ? `<a href="#/s/${next.id}">Next: ${esc(next.title)} →</a>` : `<a href="#/test/${m.id}">Module self-test →</a>`}
    </div>`;

  // items
  const itemsEl = $(".items");
  const results = {};
  const refreshHint = () => {
    const n = s.items.length;
    const answered = Object.keys(results).length;
    const right = Object.values(results).filter(Boolean).length;
    const parts = [];
    if (n) parts.push(`checks ${right}/${n}${answered < n ? ` (${n - answered} unanswered)` : ""}`);
    if (lab) parts.push(st().labPassed ? "lab passed" : "lab not passed yet");
    $("#donehint").textContent = parts.join(" · ");
  };
  if (itemsEl) {
    s.items.forEach(async (it) => {
      const box = document.createElement("div");
      itemsEl.appendChild(box);
      const item = await materialize(it);
      renderItem(box, item, { onResult: (ok) => { results[it.id] = ok; refreshHint(); } });
    });
  }
  refreshHint();

  // lab
  if (lab) {
    py.warm();
    const code = $("#code");
    const pred = $("#predict");
    pred.addEventListener("input", () => store.save((x) => { x.predictions[s.id] = pred.value; }));
    const doRun = async () => {
      if (pred.value.trim().length < 3) {
        $("#checks").innerHTML = `<p class="warn">Write a prediction first. Guessing before you look is what makes the result stick.</p>`;
        pred.focus();
        return;
      }
      $("#run").disabled = true;
      $("#checks").innerHTML = "";
      const res = await runInto($("#out"), code.value, { check: lab.check });
      $("#run").disabled = false;
      $("#solution").hidden = false;
      if (res.checks.length) {
        const passed = res.checks.every(Boolean) && !res.error;
        if (passed) store.save((x) => { x.skills[s.id] = { ...(x.skills[s.id] || {}), labPassed: true }; });
        $("#checks").innerHTML = passed
          ? `<p class="good">All ${res.checks.length} checks passed. Compare with your prediction: what surprised you?</p>`
          : `<p class="bad">${res.checks.filter(Boolean).length}/${res.checks.length} checks passed.</p>`;
        refreshHint();
      }
    };
    editor(code, doRun);
    $("#run").addEventListener("click", doRun);
    $("#resetcode").addEventListener("click", () => { code.value = lab.starter; code.dispatchEvent(new Event("input")); });
    $("#solution").addEventListener("click", () => {
      $("#soldetails").hidden = false;
      $("#soldetails").open = true;
      mountExplain($("#solx"), lab.solution || "", { glossary: C.glossary, ask: tutor.askAbout });
    });
    explainToggle(code);
  }

  tutor.setContext("s/" + s.id, () => skillContext(s, m));

  const notes = $("#notes");
  notes.addEventListener("input", () => store.save((x) => { x.notes[s.id] = notes.value; }));
  $("#done").addEventListener("click", () => {
    store.save((x) => {
      const cur = x.skills[s.id] || {};
      x.skills[s.id] = { ...cur, done: !cur.done, doneAt: cur.done ? null : store.today() };
      // Done skills feed the review queue: schedule any item never answered.
      if (!cur.done) for (const it of s.items) if (!x.items[it.id]) x.items[it.id] = { box: 1, seen: 0, right: 0, due: store.today() };
    });
    $("#done").textContent = st().done ? "Done ✓ (click to undo)" : "Mark skill done";
  });
}

// ---------------- review ----------------
function earlierItems(excludeModule, n) {
  const pool = Object.values(itemById).filter((it) => skillDone(it.skill) && skillById[it.skill].module !== excludeModule);
  const out = [];
  while (pool.length && out.length < n) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

async function viewReview() {
  setTitle("Review");
  nav("review");
  let ids = store.dueItems().filter((id) => itemById[id]);
  ids.sort(() => Math.random() - 0.5);
  ids = ids.slice(0, 20);
  main.innerHTML = `<h1>Review</h1>
    <p class="muted">Questions come back after 1, 2, 4, 8 and 16 days when you get them right, and tomorrow when you miss them. Mixed modules on purpose.</p>
    <div class="items"></div><div id="rv-end"></div>`;
  const el = $(".items");
  if (!ids.length) {
    const extra = earlierItems(null, 5);
    el.innerHTML = extra.length
      ? `<p>Nothing due. Here are ${extra.length} random questions from finished skills anyway.</p>`
      : `<p>Nothing due yet. Mark skills done and their questions join this queue.</p>`;
    ids = extra.map((x) => x.id);
  }
  for (const id of ids) {
    const box = document.createElement("div");
    el.appendChild(box);
    const it = itemById[id];
    box.insertAdjacentHTML("beforebegin", `<p class="tag">${esc(skillById[it.skill].title)}</p>`);
    renderItem(box, await materialize(it));
  }
}

// ---------------- self-test ----------------
async function viewSelfTest(m) {
  setTitle(`Self-test ${m.num}`);
  nav("home");
  const qs = [...m.selftest.map((q, i) => ({ ...q, type: "explain", id: `${m.id}.selftest.${i + 1}` })), ...earlierItems(m.id, 2)];
  const results = {};
  main.innerHTML = `<p class="crumbs"><a href="#/">Home</a> › <a href="#/m/${m.id}">Module ${esc(m.num)}</a> › Self-test</p>
    <h1>Module ${esc(m.num)} self-test</h1>
    <p>Closed book: no notes, no code, no Claude. Write an answer, then reveal and grade yourself honestly.</p>
    <div class="items"></div><div id="score"></div>`;
  const el = $(".items");
  const update = () => {
    const n = Object.keys(results).length;
    if (n < qs.length) return;
    const score = Object.values(results).filter(Boolean).length;
    store.save((s) => { (s.selftests[m.id] ||= []).push({ at: store.today(), score, total: qs.length }); });
    const pass = score / qs.length >= 0.8;
    $("#score").innerHTML = `<div class="card"><p class="big">${score}/${qs.length}</p><p>${pass
      ? "That's at or above 80%. Move on."
      : "Below 80%. Redo the lessons behind the misses, then retake it tomorrow (the delay helps)."}</p></div>`;
  };
  for (const q of qs) {
    const box = document.createElement("div");
    el.appendChild(box);
    renderItem(box, await materialize(q), { onResult: (ok) => { results[q.id] = ok; update(); }, record: !q.id.includes(".selftest.") });
  }
}

// ---------------- sandbox ----------------
function viewSandbox() {
  setTitle("Sandbox");
  nav("sandbox");
  py.warm();
  const saved = localStorage.getItem("giftcourse.sandbox") || C.sandbox_starter;
  main.innerHTML = `<h1>Sandbox</h1>
    <p class="muted">Free Python with <code>sales</code>, <code>listings</code>${store.get().dataset === "sample" ? ", <code>truth</code>" : ""}, <code>np</code>, <code>pd</code>, <code>plt</code> and <code>FEE</code> loaded. Variables persist between runs; reload the page to clear them. Data: <strong>${store.get().dataset === "sample" ? "synthetic sample" : "your data"}</strong> (<a href="#/data">change</a>). scipy, scikit-learn and statsmodels load when you import them.</p>
    <textarea class="code" id="code" spellcheck="false">${esc(saved)}</textarea>
    <div id="xview" hidden></div>
    <div class="row"><button class="primary" id="run">Run</button><span class="muted">Ctrl/⌘ + Enter</span>
      <button class="ghost" id="explain">Explain code</button>
      <button class="ghost" id="clear">Reset to example</button></div>
    <div class="out" id="out"></div>`;
  const code = $("#code");
  const go = async () => { $("#run").disabled = true; await runInto($("#out"), code.value, { persistent: true }); $("#run").disabled = false; };
  editor(code, go);
  code.addEventListener("input", () => localStorage.setItem("giftcourse.sandbox", code.value));
  $("#run").addEventListener("click", go);
  explainToggle(code);
  tutor.setContext("sandbox", () => {
    const out = $("#out")?.innerText.trim();
    return `Page: free Python sandbox (not tied to one lesson). Variables persist between runs.\nData: ${store.get().dataset === "sample" ? "synthetic sample market (truth available as \`truth\`)" : "the student's own data"}.\nVariables: sales, listings, np, pd, plt, FEE = 0.02.\nCourse modules: ${C.modules.map((x) => `${x.num} ${x.title}`).join("; ")}.\n\nStudent's code:\n\`\`\`python\n${code.value}\n\`\`\`\n\n${out ? "Last output (truncated):\n" + out.slice(-2500) : "Not run yet."}`;
  });
  $("#clear").addEventListener("click", () => { code.value = C.sandbox_starter; localStorage.removeItem("giftcourse.sandbox"); code.dispatchEvent(new Event("input")); });
}

// ---------------- data ----------------
function parseHeader(text) {
  return text.slice(0, text.indexOf("\n")).split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
}

async function viewData() {
  setTitle("Data");
  nav("data");
  const [s, l] = await Promise.all([store.getFile("sales"), store.getFile("listings")]);
  const ds = store.get().dataset;
  const rows = (f) => (f ? f.text.split("\n").filter(Boolean).length - 1 : 0);
  main.innerHTML = `<h1>Data</h1>
    <div class="card">
      <h3>Which data the labs use</h3>
      <label><input type="radio" name="ds" value="sample" ${ds === "sample" ? "checked" : ""}> Synthetic sample market (known truth, so labs can check you)</label><br>
      <label><input type="radio" name="ds" value="mine" ${ds === "mine" ? "checked" : ""} ${s ? "" : "disabled"}> My data ${s ? `(${rows(s)} sales, ${rows(l)} listings)` : "(import a sales file first)"}</label>
    </div>
    <div class="card">
      <h3>Import your logger's CSVs</h3>
      <p>Stored only in this browser (IndexedDB). Re-import to replace.</p>
      <p><label>Sales CSV <input type="file" accept=".csv,text/csv" id="f-sales"></label> ${s ? `<span class="muted">saved ${esc(s.savedAt.slice(0, 16).replace("T", " "))}</span>` : ""}</p>
      <p><label>Listings CSV <input type="file" accept=".csv,text/csv" id="f-listings"></label> ${l ? `<span class="muted">saved ${esc(l.savedAt.slice(0, 16).replace("T", " "))}</span>` : ""}</p>
      <div id="imp"></div>
      ${s || l ? `<button class="ghost" id="del">Delete my data from this browser</button>` : ""}
    </div>
    <div class="lesson">${render(C.data_schema)}</div>
    <div class="card">
      <h3>Progress backup</h3>
      <p>Progress, predictions and notes live in this browser. Export to back up or move to your iPad.</p>
      <button id="exp">Export progress</button>
      <label class="button">Import progress <input type="file" accept=".json" id="impp" hidden></label>
      <button class="ghost" id="reset">Reset all progress</button>
    </div>`;
  document.querySelectorAll("input[name=ds]").forEach((r) => r.addEventListener("change", () => {
    store.save((x) => { x.dataset = r.value; });
    py.invalidateData();
  }));
  for (const kind of ["sales", "listings"]) {
    $(`#f-${kind}`).addEventListener("change", async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const text = await f.text();
      const cols = parseHeader(text);
      const missing = REQUIRED[kind].filter((c) => !cols.includes(c));
      if (missing.length) {
        $("#imp").innerHTML = `<p class="bad">${kind}: missing columns ${missing.map((c) => `<code>${esc(c)}</code>`).join(", ")}. Nothing saved.</p>`;
        return;
      }
      await store.putFile(kind, text);
      py.invalidateData();
      if (kind === "sales") store.save((x) => { x.dataset = "mine"; });
      viewData();
    });
  }
  $("#del")?.addEventListener("click", async () => {
    if (!confirm("Delete your imported CSVs from this browser?")) return;
    await store.deleteFile("sales");
    await store.deleteFile("listings");
    store.save((x) => { x.dataset = "sample"; });
    py.invalidateData();
    viewData();
  });
  $("#exp").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([store.exportJSON()], { type: "application/json" }));
    a.download = `gift-course-progress-${store.today()}.json`;
    a.click();
  });
  $("#impp").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { store.importJSON(await f.text()); viewData(); } catch { alert("That file isn't a progress export."); }
  });
  $("#reset").addEventListener("click", () => {
    if (confirm("Erase all progress, predictions and notes in this browser? Export first if unsure.")) { store.reset(); viewData(); }
  });
}

boot();
