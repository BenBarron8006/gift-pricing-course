// "Explain code" view: shows lab code with every name, keyword and operator clickable.
// Clicking shows a plain-English note from content/glossary.yaml, or, for your own variables,
// the lines where they are defined. Line numbers offer to ask the tutor about that line.
import { render } from "./md.js";

const LIBS = new Set(["np", "pd", "plt", "scipy", "sklearn", "statistics", "stats"]);
const KEYWORDS = new Set(["for", "in", "if", "elif", "else", "def", "return", "lambda", "import", "from", "as",
  "None", "True", "False", "is", "not", "and", "or", "continue", "break", "pass", "while", "with", "try", "except",
  "class", "yield", "global", "assert", "del", "raise", "finally", "nonlocal"]);
const OPS = ["**=", "//=", "**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "->",
  "=", "+", "-", "*", "/", "%", "@", "<", ">", "&", "|", "~", "^", "(", ")", "[", "]", "{", "}", ":", ",", ".", ";"];
const KIND_LABEL = { syntax: "Python syntax", builtin: "built-in function", library: "library", function: "function",
  method: "method", data: "course data", variable: "your variable", column: "column or attribute", arg: "named argument" };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Split Python source into lines of tokens: {t: text, k: kind}
export function tokenize(src) {
  const lines = [];
  let cur = [];
  let i = 0;
  const push = (t, k) => cur.push({ t, k });
  while (i < src.length) {
    const ch = src[i];
    if (ch === "\n") { lines.push(cur); cur = []; i++; continue; }
    if (ch === " " || ch === "\t") { let j = i; while (src[j] === " " || src[j] === "\t") j++; push(src.slice(i, j), "ws"); i = j; continue; }
    if (ch === "#") { let j = src.indexOf("\n", i); if (j < 0) j = src.length; push(src.slice(i, j), "com"); i = j; continue; }
    // strings, with optional prefix like f, r, b, rb
    const sm = /^([rRbBfFuU]{0,2})("""|'''|"|')/.exec(src.slice(i, i + 5));
    if (sm && (sm[1] === "" || /[A-Za-z]/.test(ch)) && !(sm[1] && /[A-Za-z0-9_]/.test(src[i - 1] || ""))) {
      const q = sm[2];
      let j = i + sm[0].length;
      while (j < src.length && src.slice(j, j + q.length) !== q) {
        if (src[j] === "\\") j++;
        if (q.length === 1 && src[j] === "\n") break;
        j++;
      }
      j = Math.min(src.length, j + q.length);
      const text = src.slice(i, j);
      // multi-line strings: split so each line renders on its own row
      text.split("\n").forEach((part, n) => {
        if (n > 0) { lines.push(cur); cur = []; }
        push(part, /f/i.test(sm[1]) && n === 0 ? "fstr" : "str");
      });
      i = j;
      continue;
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) { push(id[0], KEYWORDS.has(id[0]) ? "kw" : "name"); i += id[0].length; continue; }
    const num = /^(\d[\d_]*\.?\d*(?:[eE][-+]?\d+)?|\.\d+)/.exec(src.slice(i));
    if (num) { push(num[0], "num"); i += num[0].length; continue; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) { push(op, "op"); i += op.length; continue; }
    push(ch, "other");
    i++;
  }
  lines.push(cur);
  return lines;
}

// Split a line into statements at top-level semicolons (ignoring ones in strings or brackets).
function statements(code) {
  const out = [];
  let depth = 0, q = null, start = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "#") break;
    else if (c === ";" && depth === 0) { out.push(code.slice(start, i)); start = i + 1; }
  }
  out.push(code.slice(start).replace(/#.*$/, ""));
  return out;
}

// Names assigned by a statement: everything left of the last top-level "=" (also a = b = 1, x, y = ...).
function assignedNames(stmt) {
  let depth = 0, q = null, last = -1;
  for (let i = 0; i < stmt.length; i++) {
    const c = stmt[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "=" && depth === 0 && stmt[i + 1] !== "=" && !"=!<>".includes(stmt[i - 1])) last = i;
  }
  if (last < 0) return [];
  const left = stmt.slice(0, last).replace(/[-+*/%@]$/, "");
  if (!/^[\w\s,=]+$/.test(left)) return [];
  return left.split(/[\s,=]+/).filter(Boolean);
}

// Where is `name` given a value in this code?
function definitions(name, lines) {
  const out = [];
  const w = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pats = [
    new RegExp(`^\\s*for\\s+[^:]*\\b${w}\\b[^:]*\\sin\\s`),
    new RegExp(`^\\s*def\\s+${w}\\s*\\(`),
    new RegExp(`^\\s*def\\s+\\w+\\s*\\([^)]*\\b${w}\\b`),
    new RegExp(`\\bimport\\b.*\\b${w}\\b`),
    new RegExp(`lambda\\s+[^:]*\\b${w}\\b[^:]*:`),
    new RegExp(`\\bfor\\s+[^\\]]*\\b${w}\\b[^\\]]*\\sin\\s`),
    new RegExp(`\\bas\\s+${w}\\b`),
  ];
  lines.forEach((text, n) => {
    const code = text.replace(/#.*$/, "");
    if (statements(text).some((st) => assignedNames(st).includes(name)) || pats.some((p) => p.test(code))) out.push(n);
  });
  return out;
}

function lineText(toks) { return toks.map((x) => x.t).join(""); }

// Work out what a clicked token means.
export function lookup(lines, li, ti, glossary) {
  const toks = lines[li];
  const tok = toks[ti];
  const prevSig = (k) => { for (let j = k - 1; j >= 0; j--) if (toks[j].k !== "ws") return j; return -1; };
  const nextSig = (k) => { for (let j = k + 1; j < toks.length; j++) if (toks[j].k !== "ws") return j; return -1; };
  if (tok.k === "fstr") return { key: 'f"', title: "f-string", ...glossary['f"'] };
  if (tok.k === "str") return { title: "text (a string)", kind: "syntax", text: "Text in quotes. Python treats it as data, not code." };
  if (tok.k === "com") return { key: "#", title: "comment", ...glossary["#"] };
  if (tok.k === "num") return tok.t.includes("_") ? { title: tok.t, ...glossary["_000"] } : { title: tok.t, kind: "syntax", text: "A number." };
  if (tok.k === "op" || tok.k === "kw") {
    const g = glossary[tok.t];
    return g ? { key: tok.t, title: tok.t, ...g } : null;
  }
  if (tok.k !== "name") return null;
  // Build the dotted chain this name belongs to, e.g. np.random.default_rng
  const chain = [tok.t];
  let j = ti;
  for (;;) {
    const d = prevSig(j);
    if (d < 0 || toks[d].t !== ".") break;
    const n = prevSig(d);
    if (n < 0 || toks[n].k !== "name") break;
    chain.unshift(toks[n].t);
    j = n;
  }
  const after = nextSig(ti);
  const isCall = after >= 0 && toks[after].t === "(";
  const isKwArg = after >= 0 && toks[after].t === "=" && insideCall(toks, ti);
  const full = chain.join(".");
  const dotBefore = (() => { const d = prevSig(j); return d >= 0 && toks[d].t === "."; })();
  if (chain.length > 1 || dotBefore) {
    const owner = chain.length > 1 ? `\`${chain.slice(0, -1).join(".")}\`` : "the thing before the dot";
    if (LIBS.has(chain[0]) && glossary[full]) return { key: full, title: full, ...glossary[full] };
    if (glossary["." + tok.t]) return { key: "." + tok.t, title: "." + tok.t, ...glossary["." + tok.t] };
    if (glossary[tok.t]) return { key: tok.t, title: tok.t, ...glossary[tok.t] };
    return { title: full, kind: isCall ? "method" : "column",
      text: isCall
        ? `\`${tok.t}\` is a method of ${owner}. Ask the tutor what it does here.`
        : `\`${tok.t}\` belongs to ${owner}. On a table it's usually a **column**: \`sales.${tok.t}\` is the ${tok.t} column of \`sales\`.` };
  }
  if (isKwArg) {
    const g = glossary[tok.t];
    return g ? { key: tok.t, title: tok.t + "=", ...g }
      : { title: tok.t + "=", kind: "arg", text: `A **named argument**: it passes a value called \`${tok.t}\` to the function this is inside.` };
  }
  if (glossary[tok.t]) return { key: tok.t, title: tok.t, ...glossary[tok.t] };
  const texts = lines.map(lineText);
  const defs = definitions(tok.t, texts);
  if (defs.length) {
    const isFn = defs.some((n) => new RegExp(`^\\s*def\\s+${tok.t}\\s*\\(`).test(texts[n]));
    const shown = defs.slice(0, 3).map((n) => `- line ${n + 1}: \`${texts[n].trim().replace(/`/g, "'")}\``).join("\n");
    return { title: tok.t, kind: "variable",
      text: `${isFn ? "A **function** you define" : "A **variable** (a named value)"} in this code, set on:\n\n${shown}${defs.length > 3 ? `\n- …and ${defs.length - 3} more` : ""}` };
  }
  return { title: tok.t, kind: "variable", text: `\`${tok.t}\` isn't defined in this code. It may come from an earlier run (in the Sandbox), or it's a typo.` };
}

function insideCall(toks, ti) {
  let depth = 0;
  for (let j = ti - 1; j >= 0; j--) {
    if (toks[j].t === ")") depth++;
    else if (toks[j].t === "(") { if (depth === 0) return true; depth--; }
  }
  return false;
}

/**
 * Render an explainable code view into `el`.
 * opts.glossary: the course glossary; opts.ask(question): send a question to the tutor (optional).
 */
export function mountExplain(el, code, { glossary, ask, startLine = 0, intro = true }) {
  const lines = tokenize(code);
  const width = String(lines.length + startLine).length;
  el.classList.add("xcode");
  el.innerHTML = `${intro ? `<p class="muted small">Click any word or symbol to see what it means. Click a line number to have the tutor explain that line.</p>` : ""}
    <div class="xlines">${lines.map((toks, li) => `<div class="xl"><button class="xno" data-l="${li}" title="Explain this line">${String(li + 1 + startLine).padStart(width, " ")}</button><code>${
      toks.map((tk, ti) => {
        const cls = { kw: "x-kw", name: "x-nm", op: "x-op", str: "x-str", fstr: "x-str x-f", com: "x-com", num: "x-num" }[tk.k] || "";
        const clickable = tk.k !== "ws" && tk.k !== "other";
        return clickable ? `<span class="xt ${cls}" data-l="${li}" data-t="${ti}">${esc(tk.t)}</span>` : esc(tk.t);
      }).join("") || " "}</code></div>`).join("")}</div>
    <div class="xbox" hidden></div>`;
  const box = el.querySelector(".xbox");
  const show = (html) => { box.hidden = false; box.innerHTML = html; };
  el.querySelectorAll(".xt").forEach((span) => span.addEventListener("click", () => {
    el.querySelectorAll(".xt.on").forEach((s) => s.classList.remove("on"));
    span.classList.add("on");
    const li = +span.dataset.l;
    const info = lookup(lines, li, +span.dataset.t, glossary);
    const line = lineText(lines[li]).trim();
    if (!info) { box.hidden = true; return; }
    show(`<div class="xhead"><code>${esc(info.title)}</code> <span class="muted small">${esc(KIND_LABEL[info.kind] || "")}</span></div>
      <div class="lesson">${render(info.text)}</div>
      ${ask ? `<button class="ghost small xask">Ask the tutor about this</button>` : ""}`);
    box.querySelector(".xask")?.addEventListener("click", () =>
      ask(`In line ${li + 1 + startLine} of my code, \`${line}\`, what does \`${info.title}\` do? Explain simply; I'm new to Python.`));
  }));
  el.querySelectorAll(".xno").forEach((b) => b.addEventListener("click", () => {
    const li = +b.dataset.l;
    const line = lineText(lines[li]).trim();
    if (!line) return;
    if (ask) ask(`Explain line ${li + 1 + startLine} of my code piece by piece, in plain English. I'm new to Python, so say what each function, variable and symbol does: \`${line}\``);
    else show(`<p class="small">The tutor isn't available here. Click the individual words on the line for explanations.</p>`);
  }));
}
