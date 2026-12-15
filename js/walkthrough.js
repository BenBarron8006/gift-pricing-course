// "Walk me through it": the code one small step at a time. Each step has a plain-English
// explanation (written in the lab/experiment YAML as `walkthrough`), the lines it covers,
// and a Run button that runs everything up to that step and shows what each new variable holds.
// Code without a written walkthrough is split automatically at blank lines between top-level blocks.
// Any step can be edited in place (TODO steps open in edit mode); runs use the edited steps, and
// onApply(fullCode), if given, copies the edited code back into the page's editor.
import { render } from "./md.js";
import * as py from "./py.js";
import { mountExplain } from "./explain.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function splitSteps(code, steps) {
  const lines = code.replace(/\n+$/, "").split("\n");
  if (steps?.length) {
    const out = [];
    let at = 0;
    for (const st of steps) {
      let from = at;
      const to = at + st.lines;
      while (from < to - 1 && !lines[from].trim()) from++;      // don't show leading blank lines
      out.push({ ...st, start: from, code: lines.slice(from, to).join("\n").replace(/\n+$/, "") });
      at = to;
    }
    if (at < lines.length) out.push({ start: at, code: lines.slice(at).join("\n"), text: "" });
    return out;
  }
  // Automatic: a new step starts after a blank line when the next line isn't indented.
  const out = [];
  let cur = [], start = 0;
  lines.forEach((line, i) => {
    const prevBlank = i > 0 && !lines[i - 1].trim();
    if (cur.some((l) => l.trim()) && prevBlank && line.trim() && !/^\s/.test(line)) {
      out.push({ start, code: cur.join("\n").replace(/\n+$/, ""), text: "" });
      cur = []; start = i;
    }
    cur.push(line);
  });
  if (cur.some((l) => l.trim())) out.push({ start, code: cur.join("\n").replace(/\n+$/, ""), text: "" });
  return out;
}

export function mountWalkthrough(el, { code, steps, params = () => null, glossary, ask, title = "", onApply = null }) {
  const parts = splitSteps(code, steps);
  const written = !!steps?.length;
  const edits = parts.map((p) => p.code);
  const opened = parts.map((p) => !!p.hint);      // TODO steps start in edit mode
  const changed = () => edits.some((c, k) => c !== parts[k].code);
  const fullCode = () => {
    // Put the edited steps back in place of the lines they came from, keeping the blank lines between.
    const lines = code.replace(/\n+$/, "").split("\n");
    const out = lines.slice(0, parts[0]?.start || 0);
    parts.forEach((p, k) => {
      const end = k + 1 < parts.length ? parts[k + 1].start : lines.length;
      const orig = p.code.split("\n").length;
      out.push(...edits[k].split("\n"), ...lines.slice(p.start + orig, end));
    });
    return out.join("\n") + "\n";
  };
  let i = 0;
  const draw = () => {
    const st = parts[i];
    el.innerHTML = `
      <div class="wt">
        <div class="wt-head">
          <strong>Step ${i + 1} of ${parts.length}</strong>
          <div class="wt-dots">${parts.map((_, k) => `<button class="wt-dot ${k === i ? "on" : ""} ${k < i ? "past" : ""}" data-k="${k}" title="Step ${k + 1}"></button>`).join("")}</div>
        </div>
        ${st.text ? `<div class="lesson wt-text">${render(st.text)}</div>`
          : `<p class="muted small">${written ? "" : "No written explanation for this code yet. Run the step to see what it makes, click any word for its meaning, or ask the tutor."}</p>`}
        <div class="wt-code" ${opened[i] ? "hidden" : ""}></div>
        <div class="wt-editbox" ${opened[i] ? "" : "hidden"}>
          <p class="muted small">${st.hint ? "Fill in the TODO here, then press <strong>Run this step</strong>." : "Change this step and press <strong>Run this step</strong> to see what happens."} Later steps use your version.</p>
          <textarea class="code wt-edit" spellcheck="false" rows="${Math.min(edits[i].split("\n").length + 1, 20)}">${esc(edits[i])}</textarea>
        </div>
        <div class="row small-row">
          <button class="ghost small" id="wt-toggle">${opened[i] ? "Explain these lines instead" : "Edit this step"}</button>
          <button class="ghost small" id="wt-undo" ${edits[i] !== st.code ? "" : "hidden"}>Undo my changes to this step</button>
          ${onApply ? `<button class="ghost small" id="wt-apply" ${changed() ? "" : "hidden"}>Copy my walkthrough code into the editor</button>` : ""}
        </div>
        ${st.hint ? `<details class="wt-hint"><summary>Stuck? Show the answer for this step</summary><div class="lesson">${render(st.hint)}</div></details>` : ""}
        <div class="row">
          <button class="ghost" id="wt-back" ${i === 0 ? "disabled" : ""}>← Back</button>
          <button class="primary" id="wt-run">Run this step</button>
          <button class="ghost" id="wt-next" ${i === parts.length - 1 ? "disabled" : ""}>Next →</button>
          ${ask ? `<button class="ghost small" id="wt-ask">Ask the tutor about this step</button>` : ""}
        </div>
        <div class="out" id="wt-out"></div>
        <div id="wt-vars"></div>
      </div>`;
    mountExplain(el.querySelector(".wt-code"), edits[i], { glossary, ask, startLine: st.start, intro: false });
    const ta = el.querySelector(".wt-edit");
    const showButtons = () => {
      el.querySelector("#wt-undo").hidden = edits[i] === st.code;
      const apply = el.querySelector("#wt-apply");
      if (apply) { apply.hidden = !changed(); apply.textContent = "Copy my walkthrough code into the editor"; }
    };
    ta.addEventListener("input", () => { edits[i] = ta.value; showButtons(); });
    ta.addEventListener("keydown", (ev) => {
      if (ev.key !== "Tab") return;
      ev.preventDefault();
      const a = ta.selectionStart;
      ta.setRangeText("    ", a, ta.selectionEnd, "end");
      edits[i] = ta.value;
      showButtons();
    });
    el.querySelector("#wt-toggle").addEventListener("click", () => { opened[i] = !opened[i]; draw(); });
    el.querySelector("#wt-undo")?.addEventListener("click", () => { edits[i] = st.code; draw(); });
    el.querySelector("#wt-apply")?.addEventListener("click", () => { onApply(fullCode()); el.querySelector("#wt-apply").textContent = "Copied into the editor ✓"; });
    el.querySelectorAll(".wt-dot").forEach((b) => b.addEventListener("click", () => { i = +b.dataset.k; draw(); }));
    el.querySelector("#wt-back").addEventListener("click", () => { i--; draw(); });
    el.querySelector("#wt-next").addEventListener("click", () => { i++; draw(); });
    el.querySelector("#wt-ask")?.addEventListener("click", () =>
      ask(`I'm on step ${i + 1} of ${parts.length} of ${title ? `"${title}"` : "this code"}. I'm new to Python. Walk me through this step slowly: what each line does, what each name holds afterwards, and why the step is needed.${st.text ? `\n\nThe step's explanation on the page says:\n${st.text}` : ""}\n\n\`\`\`python\n${edits[i]}\n\`\`\``));
    el.querySelector("#wt-run").addEventListener("click", () => runStep(i));
  };

  const runStep = async (k) => {
    const out = el.querySelector("#wt-out");
    const vars = el.querySelector("#wt-vars");
    const btn = el.querySelector("#wt-run");
    btn.disabled = true;
    out.innerHTML = `<p class="muted">Running steps 1 to ${i + 1}…</p>`;
    vars.innerHTML = "";
    const pre = document.createElement("pre");
    const prefix = edits.slice(0, k).join("\n");
    let first = true;
    const clear = () => { if (first) { out.innerHTML = ""; out.appendChild(pre); first = false; } };
    const res = await py.run(edits[k], {
      prefix: prefix || null, describe: true, params: params(),
      onText: (t, kind) => { clear(); const s = document.createElement("span"); if (kind === "stderr") s.className = "err"; s.textContent = t; pre.appendChild(s); },
      onImage: (png) => { clear(); const img = document.createElement("img"); img.src = "data:image/png;base64," + png; out.appendChild(img); },
    });
    clear();
    if (res.error) { const e = document.createElement("pre"); e.className = "err"; e.textContent = res.error; out.appendChild(e); }
    if (!pre.textContent) pre.remove();
    if (!res.error && !out.childNodes.length) out.innerHTML = `<p class="muted small">This step doesn't print anything. Its job is to make the values below.</p>`;
    if (res.described?.length) {
      vars.innerHTML = `<h4 class="wt-vh">What this step made</h4>` + res.described.map((v) => `
        <div class="wt-var"><div><code>${esc(v.name)}</code> <span class="muted small">${esc(v.kind)}</span></div>
        ${v.text ? `<pre>${esc(v.text)}</pre>` : ""}</div>`).join("");
    }
    btn.disabled = false;
  };
  draw();
}
