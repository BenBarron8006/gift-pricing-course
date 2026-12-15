// Module worker (Pyodide 314+ refuses classic workers). Runs Python off the main thread so long labs don't freeze the page.
// Loads a local copy from vendor/pyodide/ if one exists, otherwise the pinned CDN build.
const VERSION = "314.0.8";
const SOURCES = ["../vendor/pyodide/", `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full/`];

let pyodide = null;
let current = null; // id of the run in progress, for routing stdout

const post = (msg) => self.postMessage(msg);

async function boot() {
  let lastErr;
  for (const base of SOURCES) {
    try {
      const url = new URL(base, self.location.href).href;
      const head = await fetch(url + "pyodide.mjs", { method: "HEAD" });
      if (!head.ok) throw new Error(`${url}: ${head.status}`);
      const { loadPyodide } = await import(url + "pyodide.mjs");
      pyodide = await loadPyodide({ indexURL: url });
      break;
    } catch (e) {
      console.warn("Pyodide source failed:", base, e);
      lastErr = e;
    }
  }
  if (!pyodide) throw lastErr;
  pyodide.setStdout({ batched: (t) => post({ type: "stdout", id: current, text: t + "\n" }) });
  pyodide.setStderr({ batched: (t) => post({ type: "stderr", id: current, text: t + "\n" }) });
  post({ type: "status", text: "Loading numpy, pandas, matplotlib…" });
  await pyodide.loadPackage(["numpy", "pandas", "matplotlib"]);
  self.emitImage = (b64) => post({ type: "image", id: current, png: b64 });
  // Workbench helpers (param, choose, simulate_market, ...): one plain Python file, shared with the CI tests.
  const kit = await fetch(new URL("../py/labkit.py", import.meta.url)).then((r) => r.text());
  pyodide.FS.writeFile("/home/pyodide/labkit.py", kit);
  pyodide.runPython(SETUP);
}

const SETUP = `
import io, base64, json, os, sys
sys.path.insert(0, "/home/pyodide")
import labkit
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import warnings
warnings.filterwarnings("ignore", category=matplotlib.MatplotlibDeprecationWarning)
import matplotlib.pyplot as plt
from js import emitImage

def _show(*args, **kwargs):
    for num in plt.get_fignums():
        fig = plt.figure(num)
        buf = io.BytesIO()
        fig.savefig(buf, format="png", dpi=110, bbox_inches="tight")
        emitImage(base64.b64encode(buf.getvalue()).decode())
    plt.close("all")

plt.show = _show
plt.rcParams.update({"figure.figsize": (7, 3.6), "axes.grid": True, "grid.alpha": 0.3})
os.makedirs("/data", exist_ok=True)
_base = {}
_sandbox = None

def _load_data(which):
    global _base, _sandbox
    def read(name, dates):
        p = f"/data/{name}.csv"
        if not os.path.exists(p):
            return None
        df = pd.read_csv(p)
        for c in dates:
            if c in df.columns:
                df[c] = pd.to_datetime(df[c], errors="coerce")
        return df
    truth = None
    if os.path.exists("/data/truth.json"):
        with open("/data/truth.json") as f:
            truth = json.load(f)
    _base = dict(np=np, pd=pd, plt=plt, FEE=0.02, DATASET=which,
                 sales=read("sales", ["ts"]), listings=read("listings", ["listed_at", "sold_at"]),
                 truth=truth)
    _base.update({k: getattr(labkit, k) for k in labkit.__all__})
    _sandbox = None

def _new_ns(persistent):
    global _sandbox
    def fresh():
        ns = {"__name__": "__main__"}
        for k, v in _base.items():
            ns[k] = v.copy() if isinstance(v, pd.DataFrame) else v
        ns["_checks"] = []
        def check(cond, msg):
            ok = bool(cond)
            ns["_checks"].append(ok)
            print(("PASS  " if ok else "FAIL  ") + msg)
        ns["check"] = check
        return ns
    if persistent:
        if _sandbox is None:
            _sandbox = fresh()
        _sandbox["_checks"] = []
        return _sandbox
    return fresh()
`;

let ready = null;

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (!ready) ready = boot();
    await ready;
    if (msg.type === "init") {
      post({ type: "ready" });
    } else if (msg.type === "data") {
      for (const f of ["sales", "listings"]) {
        const p = `/data/${f}.csv`;
        if (msg[f]) pyodide.FS.writeFile(p, msg[f]);
        else if (pyodide.FS.analyzePath(p).exists) pyodide.FS.unlink(p);
      }
      if (msg.truth) pyodide.FS.writeFile("/data/truth.json", msg.truth);
      else if (pyodide.FS.analyzePath("/data/truth.json").exists) pyodide.FS.unlink("/data/truth.json");
      pyodide.globals.get("_load_data")(msg.which);
      post({ type: "dataReady", id: msg.id });
    } else if (msg.type === "run") {
      current = msg.id;
      const ns = pyodide.globals.get("_new_ns")(!!msg.persistent);
      const code = msg.code + (msg.check ? "\n\n# ---- checks ----\n" + msg.check : "");
      await pyodide.loadPackagesFromImports(code, {
        messageCallback: (t) => post({ type: "status", text: t }),
      });
      let error = null;
      const kit = pyodide.globals.get("labkit");
      const params = pyodide.toPy(msg.params || {});
      kit._begin(params);
      params.destroy();
      try {
        await pyodide.runPythonAsync(msg.code, { globals: ns });
        if (msg.check) await pyodide.runPythonAsync(msg.check, { globals: ns });
        await pyodide.runPythonAsync("plt.show()", { globals: ns });
      } catch (e) {
        error = String(e.message || e).split("\n").filter((l) => !l.includes('File "/lib/python')).join("\n");
      }
      const checks = ns.get("_checks").toJs();
      ns.destroy();
      const specsPy = kit._specs;
      const specs = specsPy.toJs({ dict_converter: Object.fromEntries });
      specsPy.destroy();
      kit.destroy();
      post({ type: "done", id: msg.id, error, checks, specs });
    }
  } catch (e) {
    post({ type: "fatal", id: msg.id, error: String(e.message || e) });
  }
};
