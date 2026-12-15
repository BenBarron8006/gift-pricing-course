import * as store from "./store.js";

let worker = null;
let seq = 0;
const handlers = new Map();
const statusListeners = new Set();
let dataLoaded = null; // which dataset is loaded in the worker
let dataPromise = null;

export const onStatus = (fn) => statusListeners.add(fn);
const status = (t) => statusListeners.forEach((fn) => fn(t));

function ensureWorker() {
  if (worker) return;
  worker = new Worker(new URL("./py-worker.js", import.meta.url), { type: "module" });
  status("Starting Python (first load downloads ~30 MB, then it's cached)…");
  worker.onmessage = (ev) => {
    const m = ev.data;
    if (m.type === "status") return status(m.text);
    if (m.type === "ready") return status("");
    const h = handlers.get(m.id);
    if (!h) {
      if (m.type === "fatal") status("Python failed to start: " + m.error);
      return;
    }
    if (m.type === "stdout" || m.type === "stderr") h.onText?.(m.text, m.type);
    else if (m.type === "image") h.onImage?.(m.png);
    else if (m.type === "dataReady") { handlers.delete(m.id); h.resolve(); }
    else if (m.type === "done" || m.type === "fatal") {
      handlers.delete(m.id);
      status("");
      h.resolve({ error: m.error, checks: m.checks || [], specs: m.specs || [], described: m.described || [] });
    }
  };
  worker.postMessage({ type: "init" });
}

async function datasetFiles(which) {
  if (which === "mine") {
    const [s, l] = await Promise.all([store.getFile("sales"), store.getFile("listings")]);
    return { sales: s?.text || null, listings: l?.text || null, truth: null };
  }
  const get = (p) => fetch(p).then((r) => (r.ok ? r.text() : null));
  const [sales, listings, truth] = await Promise.all([
    get("data/sample_sales.csv"), get("data/sample_listings.csv"), get("data/sample_truth.json"),
  ]);
  return { sales, listings, truth };
}

async function ensureData() {
  const which = store.get().dataset;
  if (dataLoaded === which && dataPromise) return dataPromise;
  dataLoaded = which;
  dataPromise = (async () => {
    const files = await datasetFiles(which);
    const id = ++seq;
    await new Promise((resolve) => {
      handlers.set(id, { resolve });
      worker.postMessage({ type: "data", id, which, ...files });
    });
  })();
  return dataPromise;
}

export function invalidateData() { dataLoaded = null; dataPromise = null; }

export async function run(code, { check = null, persistent = false, params = null, prefix = null, describe = false, onText, onImage } = {}) {
  ensureWorker();
  await ensureData();
  const id = ++seq;
  return new Promise((resolve) => {
    handlers.set(id, { resolve, onText, onImage });
    worker.postMessage({ type: "run", id, code, check, persistent, params, prefix, describe });
  });
}

export function warm() { ensureWorker(); ensureData(); }
