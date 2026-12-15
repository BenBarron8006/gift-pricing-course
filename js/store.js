// Progress lives in localStorage; your gift data lives in IndexedDB (it can be large).
// Nothing leaves the browser. Use Export on the Data page to back up or move devices.

const KEY = "giftcourse.v1";

const blank = () => ({
  startDate: null,     // ISO date the sprint started
  skills: {},          // skillId -> { done: bool, doneAt, labPassed: bool }
  items: {},           // itemId  -> { box: 1..5, due: ISO date, seen, right, last }
  predictions: {},     // skillId -> text written before running the lab
  notes: {},           // skillId -> text
  selftests: {},       // moduleId -> [{ at, score, total }]
  dataset: "sample",   // "sample" | "mine"
  lab: { files: {}, exp: {} }, // Workbench: your algorithms {id: {name, code, values, updated}}, edits to experiments {id: {code, values}}
});

let state = load();

function load() {
  try {
    return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {
    return blank();
  }
}

export function get() { return state; }

export function save(mutator) {
  if (mutator) mutator(state);
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function exportJSON() { return JSON.stringify(state, null, 1); }

export function importJSON(text) {
  const parsed = JSON.parse(text);
  state = Object.assign(blank(), parsed);
  save();
}

export function reset() { state = blank(); save(); }

// ---------- spaced review (Leitner boxes: 1, 2, 4, 8, 16 days) ----------
const INTERVALS = [0, 1, 2, 4, 8, 16];

export function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function addDays(iso, n) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export function recordAnswer(itemId, correct) {
  save((s) => {
    const r = s.items[itemId] || { box: 1, seen: 0, right: 0 };
    r.seen += 1;
    if (correct) r.right += 1;
    r.box = correct ? Math.min(5, r.box + 1) : 1;
    r.last = today();
    r.due = addDays(today(), INTERVALS[r.box]);
    s.items[itemId] = r;
  });
}

export function dueItems() {
  const t = today();
  return Object.entries(state.items).filter(([, r]) => r.due <= t).map(([id]) => id);
}

// ---------- your own data (IndexedDB) ----------
const DB = "giftcourse-data";

function db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putFile(name, text) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction("files", "readwrite");
    tx.objectStore("files").put({ text, savedAt: new Date().toISOString() }, name);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

export async function getFile(name) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = d.transaction("files").objectStore("files").get(name);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteFile(name) {
  const d = await db();
  return new Promise((resolve) => {
    const tx = d.transaction("files", "readwrite");
    tx.objectStore("files").delete(name);
    tx.oncomplete = resolve;
  });
}
