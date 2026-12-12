import { render, inline } from "./md.js";
import * as store from "./store.js";

export function rng(seed) {
  // mulberry32: small, seeded, good enough for question variants
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const genCache = new Map();

// Turn a bundle item into a concrete question. Generated items get fresh numbers each time.
export async function materialize(item, seed = Math.floor(Math.random() * 2 ** 31)) {
  if (!item.generator) return item;
  if (!genCache.has(item.generator)) genCache.set(item.generator, import("../" + item.generator));
  const mod = await genCache.get(item.generator);
  const fn = mod[item.export || "default"];
  return { ...item, ...fn(rng(seed)), seed };
}

function parseNumber(s) {
  if (s == null) return NaN;
  let t = String(s).trim().replace(/,/g, "").replace(/\s+/g, "");
  let scale = 1;
  if (t.endsWith("%")) t = t.slice(0, -1);
  if (/k$/i.test(t)) { scale = 1000; t = t.slice(0, -1); }
  if (/^[-+]?\d*\.?\d+\/\d*\.?\d+$/.test(t)) {
    const [a, b] = t.split("/").map(Number);
    return (a / b) * scale;
  }
  return Number(t) * scale;
}

function checkNumeric(spec, raw) {
  const x = parseNumber(raw);
  if (!Number.isFinite(x)) return { ok: false, msg: "Enter a number." };
  const tol = spec.tol ?? Math.abs(spec.value) * (spec.rel ?? 0.01);
  if (Math.abs(x - spec.value) <= tol) return { ok: true };
  for (const m of spec.misconceptions || []) {
    const mt = m.tol ?? tol;
    if (Math.abs(x - m.value) <= mt) return { ok: false, msg: m.feedback };
  }
  return { ok: false };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Renders one item into `el`. onResult(correct) fires once, on the first graded attempt.
export function renderItem(el, item, { onResult, record = true } = {}) {
  let graded = false;
  let hintIdx = 0;
  const finish = (ok) => {
    if (graded) return;
    graded = true;
    if (record) store.recordAnswer(item.id, ok);
    onResult?.(ok);
  };
  const hints = item.hints || [];
  el.classList.add("item");
  el.innerHTML = `
    <div class="prompt">${render(item.prompt)}</div>
    <div class="answer-area"></div>
    <div class="row">
      ${hints.length ? `<button class="ghost hint-btn">Hint</button>` : ""}
    </div>
    <div class="hints"></div>
    <div class="feedback"></div>`;
  const area = el.querySelector(".answer-area");
  const fb = el.querySelector(".feedback");
  // `final` = no more attempts: show the worked explanation.
  const showFeedback = (ok, msg, final = ok) => {
    fb.className = "feedback " + (ok ? "good" : "bad");
    fb.innerHTML = `<strong>${ok ? "Right." : "Not quite."}</strong> ${msg ? inline(msg) : ""}` +
      (item.explanation && final ? `<div class="explain">${render(item.explanation)}</div>` : "");
  };
  el.querySelector(".hint-btn")?.addEventListener("click", () => {
    if (hintIdx < hints.length) {
      el.querySelector(".hints").insertAdjacentHTML("beforeend", `<div class="hint">${inline(hints[hintIdx++])}</div>`);
    }
  });

  if (item.type === "numeric") {
    area.innerHTML = `<input type="text" inputmode="decimal" placeholder="${esc(item.placeholder || "your answer")}">
      <button class="primary">Check</button>${item.unit ? `<span class="unit">${esc(item.unit)}</span>` : ""}`;
    const input = area.querySelector("input");
    let tries = 0;
    const go = () => {
      const r = checkNumeric(item.answer, input.value);
      if (Number.isNaN(parseNumber(input.value))) return showFeedback(false, r.msg);
      tries++;
      finish(r.ok);
      if (r.ok) showFeedback(true, "");
      else if (tries >= 2) showFeedback(false, (r.msg ? r.msg + " " : "") + `The answer is **${item.answer.display ?? item.answer.value}**.`, true);
      else showFeedback(false, (r.msg || "") + " Try once more.");
    };
    area.querySelector("button").addEventListener("click", go);
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
  } else if (item.type === "choice") {
    area.innerHTML = item.choices.map((c, i) =>
      `<button class="choice" data-i="${i}">${inline(c.text)}</button>`).join("");
    area.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => {
      const c = item.choices[+b.dataset.i];
      finish(!!c.correct);
      b.classList.add(c.correct ? "picked-good" : "picked-bad");
      showFeedback(!!c.correct, c.feedback || "", true);
    }));
  } else if (item.type === "explain") {
    area.innerHTML = `<textarea rows="4" placeholder="Answer in your own words before revealing."></textarea>
      <button class="primary reveal">Reveal model answer</button>`;
    area.querySelector(".reveal").addEventListener("click", () => {
      const ta = area.querySelector("textarea");
      if (ta.value.trim().length < 15) {
        fb.className = "feedback bad";
        fb.textContent = "Write an attempt first. Retrieval only works if you actually try.";
        return;
      }
      fb.className = "feedback";
      fb.innerHTML = `<div class="model">${render(item.model_answer)}</div>
        <div class="row">Did your answer contain the key points?
          <button class="good-btn">Yes</button><button class="bad-btn">Not really</button></div>`;
      fb.querySelector(".good-btn").onclick = () => { finish(true); fb.querySelector(".row").innerHTML = "Marked right."; };
      fb.querySelector(".bad-btn").onclick = () => { finish(false); fb.querySelector(".row").innerHTML = "Marked for earlier review."; };
    });
  }
}
