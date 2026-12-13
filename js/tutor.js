// AI tutor. Two backends, picked automatically:
// 1. Claude via Claude Code on this computer (your subscription), when the site is served by
//    tools/tutor_bridge.py. Fast; questions go to Anthropic the same way Claude Code's do.
// 2. Otherwise a small open model on your own GPU through WebLLM (WebGPU). Nothing leaves the
//    device, but it needs a strong GPU.
// Either way the tutor only sees what the current page hands it.
import { render } from "./md.js";

const MODELS = [
  { key: "4b", label: "Qwen3.5 4B: laptop or desktop (about 2.5 GB download, needs about 4 GB of GPU memory)", f16: "Qwen3.5-4B-q4f16_1-MLC", f32: "Qwen3.5-4B-q4f32_1-MLC" },
  { key: "2b", label: "Qwen3.5 2B: iPad, phone or weak laptop (about 1.3 GB download, about 2.2 GB of GPU memory)", f16: "Qwen3.5-2B-q4f16_1-MLC", f32: "Qwen3.5-2B-q4f32_1-MLC" },
];
const PREF = "giftcourse.tutor.model";
const CLAUDE_PREF = "giftcourse.tutor.claude";
const CLAUDE_MODELS = [
  { key: "sonnet", label: "Sonnet (best answers)" },
  { key: "haiku", label: "Haiku (fastest, lightest on your usage limits)" },
];
let bridge = null;     // null = not checked yet, true/false after probing /api/tutor/health
let aborter = null;
const CTX_TOKENS = 8192;
const MAX_OUT = 900;
const SYSTEM_CHARS = 17000; // ~4.8k tokens, leaves room for the chat and the answer
const HISTORY_CHARS = 5000;

let lib = null;        // the WebLLM module, loaded on first use
let engine = null;
let engineModel = null;
let loading = null;
let f16 = null;        // does this GPU support 16-bit floats in shaders?
let busy = false;

let getContext = null; // set by the current page
let pageKey = null;
const chats = new Map(); // pageKey -> [{role, content}]

let panel, fab;
const $ = (s) => panel.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function setContext(key, fn) {
  pageKey = key;
  getContext = fn;
  ensureUI();
  fab.hidden = !fn;
  if (!fn) panel.hidden = true;
  else if (!panel.hidden) drawChat();
}

// Open the panel and ask `q` (used by the code explainer). If no tutor is ready yet,
// the question waits in the box until one is.
export async function askAbout(q) {
  ensureUI();
  if (!getContext) return;
  panel.hidden = false;
  await open();
  $("#t-q").value = q;
  if (bridge || engineModel) ask();
  else $("#t-q").focus();
}

function hasWebGPU() { return typeof navigator !== "undefined" && "gpu" in navigator; }

async function gpuInfo() {
  if (f16 !== null) return f16;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) { f16 = false; return f16; }
    f16 = adapter.features.has("shader-f16");
    return f16;
  } catch { f16 = false; return f16; }
}

function chosen() {
  const k = localStorage.getItem(PREF) || "4b";
  return MODELS.find((m) => m.key === k) || MODELS[0];
}
function modelId(m) { return f16 ? m.f16 : m.f32; }

async function loadLib() {
  if (!lib) lib = await import("../vendor/web-llm.mjs");
  return lib;
}

async function load() {
  if (engineModel && engineModel === modelId(chosen())) return engine;
  if (loading) return loading;
  loading = (async () => {
    const L = await loadLib();
    const id = modelId(chosen());
    const status = $("#t-status");
    const onProgress = (r) => { status.textContent = r.text; };
    if (!engine) {
      engine = new L.WebWorkerMLCEngine(
        new Worker(new URL("./tutor-worker.js", import.meta.url), { type: "module" }),
        { initProgressCallback: onProgress });
    }
    engineModel = null;
    try {
      await engine.reload(id, { context_window_size: CTX_TOKENS });
    } catch (e) {
      // Some GPUs can't fit the bigger window; fall back to the model's default.
      console.warn("tutor: 8k context failed, retrying at 4k", e);
      await engine.reload(id);
    }
    engineModel = id;
    status.textContent = `Tutor ready (${id}). Runs on your GPU; nothing leaves this device.`;
    return engine;
  })();
  try { return await loading; } finally { loading = null; }
}

function ensureUI() {
  if (panel) return;
  fab = document.createElement("button");
  fab.id = "tutor-fab";
  fab.className = "primary";
  fab.textContent = "Ask the tutor";
  fab.hidden = true;
  fab.addEventListener("click", () => { panel.hidden = !panel.hidden; if (!panel.hidden) open(); });
  panel = document.createElement("aside");
  panel.id = "tutor";
  panel.hidden = true;
  panel.innerHTML = `
    <div class="t-head"><strong>Tutor</strong><span class="muted">local model, this page only</span>
      <button class="ghost" id="t-new" title="Clear this page's chat">New chat</button>
      <button class="ghost" id="t-close" aria-label="Close">✕</button></div>
    <div id="t-setup"></div>
    <div id="t-log"></div>
    <form id="t-form">
      <textarea id="t-q" rows="2" placeholder="Ask about this lesson, a check question, your code or its output."></textarea>
      <div class="row"><button class="primary" id="t-send" type="submit">Ask</button>
        <button class="ghost" id="t-stop" type="button" hidden>Stop</button>
        <span class="muted small">Enter sends, Shift+Enter for a new line</span></div>
    </form>
    <p id="t-status" class="muted small"></p>`;
  document.body.append(fab, panel);
  $("#t-close").addEventListener("click", () => { panel.hidden = true; });
  $("#t-new").addEventListener("click", () => { chats.delete(pageKey); drawChat(); });
  $("#t-form").addEventListener("submit", (e) => { e.preventDefault(); ask(); });
  $("#t-q").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); }
  });
  $("#t-stop").addEventListener("click", () => { aborter?.abort(); engine?.interruptGenerate(); });
}

async function probeBridge() {
  if (bridge !== null) return bridge;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 1500);
    const r = await fetch("/api/tutor/health", { signal: ctl.signal, cache: "no-store" });
    clearTimeout(t);
    const j = r.ok ? await r.json() : null;
    bridge = !!(j && j.ok);
  } catch { bridge = false; }
  return bridge;
}

async function open() {
  drawChat();
  const setup = $("#t-setup");
  $("#t-form").hidden = false;
  if (await probeBridge()) {
    const cur = localStorage.getItem(CLAUDE_PREF) || "sonnet";
    setup.innerHTML = `<p class="small">Answers come from <strong>Claude</strong> through Claude Code on this computer, so they use your Claude subscription. Claude sees only this page.</p>
      <label class="small">Model <select id="t-cmodel">${CLAUDE_MODELS.map((m) => `<option value="${m.key}" ${m.key === cur ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select></label>`;
    $("#t-cmodel").addEventListener("change", (e) => localStorage.setItem(CLAUDE_PREF, e.target.value));
    return;
  }
  const hint = `<p class="small">Faster option: on your computer run <code>python tools/tutor_bridge.py</code> in the course folder and open <code>http://localhost:8000</code>. The tutor then uses Claude through your subscription.</p>`;
  if (!hasWebGPU()) {
    setup.innerHTML = `<p class="warn">This browser doesn't have WebGPU, which the local tutor needs. Use Chrome or Edge on Windows/Mac, or Safari 26+ on iPad/iPhone.</p>` + hint;
    $("#t-form").hidden = true;
    return;
  }
  if (engineModel) {
    setup.innerHTML = `<p class="muted small">Using ${esc(engineModel)}. <button class="ghost small" id="t-switch">Change model</button></p>` + hint;
    $("#t-switch").addEventListener("click", showSetup);
    return;
  }
  showSetup();
}

async function showSetup() {
  const setup = $("#t-setup");
  await gpuInfo();
  const cur = chosen();
  setup.innerHTML = `<p class="small">Faster option: run <code>python tools/tutor_bridge.py</code> in the course folder on your computer and open <code>http://localhost:8000</code>, so the tutor uses Claude through your subscription. Or run a small model on your own GPU:</p>
    <p class="small">The tutor is a small open model that runs on <strong>your</strong> GPU. It reads this page (lesson, check questions, your lab code, prediction and output) and answers about that. It is much weaker than a big cloud model, so treat its maths as a hint and check it in the lab.</p>
    <label class="small">Model <select id="t-model">${MODELS.map((m) => `<option value="${m.key}" ${m.key === cur.key ? "selected" : ""}>${esc(m.label)}</option>`).join("")}</select></label>
    <div class="row"><button class="primary" id="t-load">Load tutor</button>
      <button class="ghost small" id="t-del" hidden>Delete downloaded model</button></div>
    <p class="muted small">First load downloads the model once from Hugging Face and caches it in this browser; after that it loads from disk${f16 === false ? ". Your GPU lacks 16-bit shader support, so the 32-bit build is used (a bit bigger)" : ""}.</p>`;
  $("#t-model").addEventListener("change", (e) => { localStorage.setItem(PREF, e.target.value); refreshCached(); });
  $("#t-load").addEventListener("click", async () => {
    $("#t-load").disabled = true;
    try { await load(); open(); $("#t-q").focus(); }
    catch (e) {
      $("#t-load").disabled = false;
      $("#t-status").textContent = "";
      setup.insertAdjacentHTML("beforeend", `<p class="bad small">Couldn't load the model: ${esc(e.message || e)}. If it ran out of GPU memory, pick the 2B model.</p>`);
    }
  });
  $("#t-del").addEventListener("click", async () => {
    const L = await loadLib();
    await L.deleteModelAllInfoInCache(modelId(chosen()));
    refreshCached();
  });
  refreshCached();
}

async function refreshCached() {
  try {
    const L = await loadLib();
    const yes = await L.hasModelInCache(modelId(chosen()));
    const del = panel.querySelector("#t-del");
    if (del) del.hidden = !yes;
    const btn = panel.querySelector("#t-load");
    if (btn) btn.textContent = yes ? "Load tutor (already downloaded)" : "Download and load tutor";
  } catch { /* cache API unavailable; ignore */ }
}

function clip(s, n) { s = String(s ?? ""); return s.length > n ? s.slice(0, n) + "\n…(cut)" : s; }

function systemPrompt() {
  const ctx = getContext ? getContext() : "";
  return clip(`You are a patient tutor inside a self-study course on pricing and trading Telegram gifts (thin digital collectibles priced in Gram, with a 2% fee). Assume the student is comfortable with algebra and calculus but new to statistics: lead with intuition and a concrete gift-pricing example, then the formula if it helps.

Rules:
- Answer only from the page context below and standard knowledge needed to explain it. If the question is outside this page, say so in one sentence and point to what the page does cover.
- If the context doesn't contain something, say you don't know rather than guess. Never invent numbers from the data; tell the student which line of code would compute it.
- For a check question or the lab, give a hint or the next step first. Give the full answer only if the student asks for it.
- When you show code, use Python with pandas/numpy and the variables the lab already has (sales, listings, np, pd, plt, FEE).
- Be brief: a few short paragraphs at most. Use Markdown, and $...$ for maths.

=== PAGE CONTEXT ===
${ctx}`, SYSTEM_CHARS);
}

function history() {
  const all = chats.get(pageKey) || [];
  const out = [];
  let n = 0;
  for (let i = all.length - 1; i >= 0; i--) {
    n += all[i].content.length;
    if (n > HISTORY_CHARS && out.length) break;
    out.unshift(all[i]);
  }
  return out;
}

// The model's Markdown goes through the same renderer as lessons; strip anything active.
function safe(html) {
  const t = document.createElement("template");
  t.innerHTML = html;
  t.content.querySelectorAll("script,style,iframe,object,embed,link,meta,form").forEach((n) => n.remove());
  t.content.querySelectorAll("*").forEach((el) => {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    }
  });
  return t.innerHTML;
}
const clean = (s) => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();

function drawChat() {
  const log = $("#t-log");
  const msgs = chats.get(pageKey) || [];
  log.innerHTML = msgs.length ? msgs.map((m) => m.role === "user"
    ? `<div class="t-q">${esc(m.content)}</div>`
    : `<div class="t-a lesson">${safe(render(m.content))}</div>`).join("")
    : `<p class="muted small">Ask anything about this page. Examples: "Why log prices instead of raw?", "My check 3 fails, what am I missing?", "Explain this line of the starter code."</p>`;
  log.scrollTop = log.scrollHeight;
}

async function ask() {
  const q = $("#t-q").value.trim();
  if (!q || busy) return;
  if (!bridge && !engineModel) {
    $("#t-status").textContent = "Load the tutor first (button above).";
    return;
  }
  busy = true;
  $("#t-q").value = "";
  const key = pageKey;
  if (!chats.has(key)) chats.set(key, []);
  const msgs = chats.get(key);
  msgs.push({ role: "user", content: q });
  drawChat();
  const log = $("#t-log");
  const box = document.createElement("div");
  box.className = "t-a lesson";
  box.innerHTML = `<p class="muted">Thinking…</p>`;
  log.appendChild(box);
  $("#t-send").disabled = true;
  $("#t-stop").hidden = false;
  let text = "";
  let last = 0;
  try {
    const show = () => {
      const now = performance.now();
      if (now - last > 150) {
        last = now;
        box.innerHTML = safe(render(clean(text)));
        log.scrollTop = log.scrollHeight;
      }
    };
    if (bridge) {
      text = await askBridge(history(), (t) => { text += t; show(); });
    } else {
      const stream = await engine.chat.completions.create({
        messages: [{ role: "system", content: systemPrompt() }, ...history()],
        stream: true,
        temperature: 0.6,
        top_p: 0.8,
        max_tokens: MAX_OUT,
        extra_body: { enable_thinking: false },
      });
      for await (const chunk of stream) {
        text += chunk.choices[0]?.delta?.content || "";
        show();
      }
    }
    text = clean(text) || "(no answer)";
    msgs.push({ role: "assistant", content: text });
  } catch (e) {
    if (e.name === "AbortError") { msgs.push({ role: "assistant", content: clean(text) + "\n\n*(stopped)*" }); return; }
    const tooLong = !bridge && /context|exceed|prompt/i.test(String(e.message || e));
    msgs.push({ role: "assistant", content: tooLong
      ? "That chat got too long for my memory. Press **New chat** and ask again."
      : `Something went wrong: ${String(e.message || e)}` });
  } finally {
    busy = false;
    aborter = null;
    $("#t-send").disabled = false;
    $("#t-stop").hidden = true;
    if (pageKey === key) drawChat();
  }
}

// Streams an answer from tools/tutor_bridge.py (NDJSON lines: {t}, {error}, {done}).
async function askBridge(messages, onText) {
  aborter = new AbortController();
  const r = await fetch("/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: localStorage.getItem(CLAUDE_PREF) || "sonnet", system: systemPrompt(), messages }),
    signal: aborter.signal,
  });
  if (!r.ok) {
    let msg = `HTTP ${r.status}`;
    try { msg = (await r.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "", text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.t) { text += ev.t; onText(ev.t); }
      if (ev.error) throw new Error(ev.error);
    }
  }
  return text;
}
