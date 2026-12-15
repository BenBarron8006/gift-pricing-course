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

def _describe(ns, src):
    """For the walkthrough: what did this step create? One entry per name it assigns."""
    import ast
    try:
        tree = ast.parse(src)
    except SyntaxError:
        return []
    names = []
    def add(n):
        if n not in names:
            names.append(n)
    for node in tree.body:
        targets = []
        if isinstance(node, ast.Assign):
            targets = node.targets
        elif isinstance(node, (ast.AugAssign, ast.AnnAssign, ast.For)):
            targets = [node.target]
        elif isinstance(node, ast.FunctionDef):
            add(node.name)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            for a in node.names:
                add(a.asname or a.name.split(".")[0])
        for t in targets:
            if isinstance(t, ast.Subscript) and isinstance(t.value, ast.Name):
                add(t.value.id)          # df["col"] = ...: show the table
            for n in ast.walk(t):
                if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store):
                    add(n.id)
    out = []
    for n in names[:12]:
        if n not in ns:
            continue
        v = ns[n]
        try:
            out.append({"name": n, **_summary(v)})
        except Exception as e:
            out.append({"name": n, "kind": type(v).__name__, "text": ""})
    return out

def _summary(v):
    import types
    if v is None:
        return {"kind": "None", "text": "Empty: nothing has been put here yet. If this line says TODO, this is what you fill in."}
    if isinstance(v, pd.DataFrame):
        with pd.option_context("display.max_columns", 8, "display.width", 120, "display.max_colwidth", 18):
            return {"kind": f"table (DataFrame): {len(v):,} rows × {v.shape[1]} columns", "text": v.head(5).to_string()}
    if isinstance(v, pd.Series):
        return {"kind": f"column (Series): {len(v):,} values, type {v.dtype}", "text": v.head(6).to_string()}
    if isinstance(v, np.ndarray):
        shape = " × ".join(str(d) for d in v.shape) or "single value"
        first = np.array2string(v.ravel()[:8], precision=4, separator=", ")
        return {"kind": f"array (numpy): {shape}, type {v.dtype}", "text": ("first values: " if v.size > 8 else "") + first + (" ..." if v.size > 8 else "")}
    if isinstance(v, (bool, np.bool_)):
        return {"kind": "True/False value (bool)", "text": str(bool(v))}
    if isinstance(v, (int, np.integer)):
        return {"kind": "whole number (int)", "text": f"{int(v):,}"}
    if isinstance(v, (float, np.floating)):
        return {"kind": "decimal number (float)", "text": f"{float(v):.6g}"}
    if isinstance(v, str):
        return {"kind": "text (str)", "text": repr(v[:200])}
    if isinstance(v, types.FunctionType):
        import inspect
        doc = (v.__doc__ or "").strip().split("\\n")[0]
        return {"kind": "function you defined", "text": f"{v.__name__}{inspect.signature(v)}" + (f"\\n{doc}" if doc else "") + "\\nIt doesn't run until something calls it."}
    if isinstance(v, types.ModuleType):
        return {"kind": "library (module)", "text": v.__name__}
    if isinstance(v, dict):
        items = list(v.items())[:6]
        return {"kind": f"dictionary (dict): {len(v)} entries", "text": "\\n".join(f"{k!r}: {_short(x)}" for k, x in items) + ("\\n..." if len(v) > 6 else "")}
    if isinstance(v, (list, tuple)):
        kind = "list" if isinstance(v, list) else "tuple"
        return {"kind": f"{kind}: {len(v)} items", "text": "[" + ", ".join(_short(x) for x in v[:8]) + (", ..." if len(v) > 8 else "") + "]"}
    if callable(v):
        return {"kind": "function", "text": getattr(v, "__name__", type(v).__name__)}
    return {"kind": type(v).__name__, "text": repr(v)[:300]}

def _short(x):
    if isinstance(x, (float, np.floating)):
        return f"{float(x):.4g}"
    if isinstance(x, np.ndarray):
        return f"array of {x.size}"
    if isinstance(x, pd.DataFrame):
        return f"table {x.shape[0]}×{x.shape[1]}"
    if isinstance(x, pd.Series):
        return f"column of {len(x)}"
    if callable(x) and hasattr(x, "__name__"):
        return "a small lambda function" if x.__name__ == "<lambda>" else f"the function {x.__name__}"
    r = repr(x)
    return r if len(r) < 40 else r[:37] + "..."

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
      const code = (msg.prefix || "") + "\n" + msg.code + (msg.check ? "\n\n# ---- checks ----\n" + msg.check : "");
      await pyodide.loadPackagesFromImports(code, {
        messageCallback: (t) => post({ type: "status", text: t }),
      });
      let error = null;
      const kit = pyodide.globals.get("labkit");
      const params = pyodide.toPy(msg.params || {});
      kit._begin(params);
      params.destroy();
      let described = null;
      try {
        if (msg.prefix) {
          // Walkthrough: run the earlier steps silently, then only this step shows output.
          current = -1;
          try {
            await pyodide.runPythonAsync(msg.prefix, { globals: ns });
          } catch (e) {
            current = msg.id;
            throw new Error("An earlier step failed, so this one can't run yet:\n" + String(e.message || e));
          }
          await pyodide.runPythonAsync("plt.close('all')", { globals: ns });
          current = msg.id;
        }
        await pyodide.runPythonAsync(msg.code, { globals: ns });
        if (msg.check) await pyodide.runPythonAsync(msg.check, { globals: ns });
        await pyodide.runPythonAsync("plt.show()", { globals: ns });
        if (msg.describe) {
          const d = pyodide.globals.get("_describe")(ns, msg.code);
          described = d.toJs({ dict_converter: Object.fromEntries });
          d.destroy();
        }
      } catch (e) {
        error = String(e.message || e).split("\n").filter((l) => !l.includes('File "/lib/python')).join("\n");
      }
      const checks = ns.get("_checks").toJs();
      ns.destroy();
      const specsPy = kit._specs;
      const specs = specsPy.toJs({ dict_converter: Object.fromEntries });
      specsPy.destroy();
      kit.destroy();
      current = msg.id;
      post({ type: "done", id: msg.id, error, checks, specs, described });
    }
  } catch (e) {
    post({ type: "fatal", id: msg.id, error: String(e.message || e) });
  }
};
