"""Serve the course locally and answer tutor questions through Claude Code.

    python tools/tutor_bridge.py            # then open http://localhost:8000
    python tools/tutor_bridge.py --port 8123
    python tools/tutor_bridge.py --app      # desktop-app mode (what the shortcut runs)

Each question runs `claude -p` (the Claude Code CLI), so it uses whatever
Claude Code is signed in with: your Claude subscription. ANTHROPIC_API_KEY is
removed from the child's environment so it can't silently bill an API key.

The model gets no tools, no MCP servers and an empty working folder: it can only
read the page context the site sends and write an answer. Only pages served by
this bridge can call it (the Origin header is checked), and it listens on
127.0.0.1 only.

Standard library only. Needs Claude Code installed and signed in (`claude` on PATH).
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import zipfile
import io
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = {"haiku", "sonnet", "opus"}
MAX_BODY = 200_000
TIMEOUT_S = 180
LAST_SEEN = [time.time()]  # last request from an open course page (pages ping every 30 s)


def claude_path() -> str | None:
    found = shutil.which("claude")
    if found:
        return found
    # The native installer puts it here but doesn't always add it to PATH.
    for name in ("claude.exe", "claude"):
        p = Path.home() / ".local" / "bin" / name
        if p.exists():
            return str(p)
    return None


def transcript(messages: list[dict]) -> str:
    """Earlier turns plus the new question, as one prompt for `claude -p`."""
    *earlier, last = messages
    out = []
    if earlier:
        out.append("Earlier in this chat:")
        for m in earlier:
            who = "Student" if m.get("role") == "user" else "Tutor"
            out.append(f"{who}: {m.get('content', '')}")
        out.append("")
        out.append("New question from the student:")
    out.append(str(last.get("content", "")))
    return "\n".join(out)


class Handler(SimpleHTTPRequestHandler):
    server_version = "GiftCourseTutor/1"

    def log_message(self, fmt, *args):  # keep the console quiet except for questions
        if self.path.startswith("/api/"):
            sys.stderr.write("%s %s\n" % (self.command, self.path))

    def end_headers(self):
        # Always fetch fresh site files while developing locally.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _origin_ok(self) -> bool:
        origin = self.headers.get("Origin")
        if origin is None:
            return True
        host = self.headers.get("Host", "")
        return origin in (f"http://{host}",)

    def _json(self, code: int, obj) -> None:
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        LAST_SEEN[0] = time.time()
        if self.path == "/api/ping":
            self.send_response(204)
            self.end_headers()
            return
        if self.path == "/api/tutor/health":
            path = claude_path()
            return self._json(200, {"ok": bool(path), "claude": bool(path), "models": sorted(MODELS)})
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/tutor":
            return self._json(404, {"error": "not found"})
        if not self._origin_ok():
            return self._json(403, {"error": "only pages served by this bridge may ask"})
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return self._json(413, {"error": "request too large"})
        try:
            req = json.loads(self.rfile.read(n))
            system = str(req["system"])
            messages = [m for m in req["messages"] if m.get("role") in ("user", "assistant")]
            model = req.get("model", "haiku")
            assert messages and messages[-1]["role"] == "user" and model in MODELS
        except Exception:
            return self._json(400, {"error": "bad request"})

        exe = claude_path()
        if not exe:
            return self._json(503, {"error": "Claude Code isn't on PATH. Install it and run `claude` once to sign in."})

        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()

        def send(obj) -> bool:
            try:
                self.wfile.write((json.dumps(obj) + "\n").encode())
                self.wfile.flush()
                return True
            except (BrokenPipeError, ConnectionResetError):
                return False

        env = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN")}
        with tempfile.TemporaryDirectory(prefix="tutor-") as work:
            sys_file = Path(work) / "system.txt"
            sys_file.write_text(system, encoding="utf-8")
            cmd = [
                exe, "-p",
                "--model", model,
                "--system-prompt-file", str(sys_file),
                "--tools", "",
                "--strict-mcp-config",
                "--no-session-persistence",
                "--output-format", "stream-json",
                "--include-partial-messages",
                "--verbose",
            ]
            proc = subprocess.Popen(
                cmd, cwd=work, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace",
            )
            timer = threading.Timer(TIMEOUT_S, proc.kill)
            timer.start()
            streamed = False
            final_error = None
            try:
                proc.stdin.write(transcript(messages))
                proc.stdin.close()
                for line in proc.stdout:
                    try:
                        ev = json.loads(line)
                    except ValueError:
                        continue
                    if ev.get("type") == "stream_event":
                        e = ev.get("event", {})
                        d = e.get("delta", {})
                        if e.get("type") == "content_block_delta" and d.get("type") == "text_delta":
                            streamed = True
                            if not send({"t": d.get("text", "")}):
                                proc.kill()
                                return
                    elif ev.get("type") == "result":
                        if ev.get("is_error"):
                            final_error = str(ev.get("result") or ev.get("subtype") or "Claude Code returned an error")
                        elif not streamed and ev.get("result"):
                            send({"t": ev["result"]})
                proc.wait()
                if final_error is None and proc.returncode != 0:
                    err = proc.stderr.read().strip()
                    final_error = err[-600:] or f"claude exited with code {proc.returncode}"
                if final_error:
                    send({"error": final_error})
                send({"done": True})
            finally:
                timer.cancel()
                if proc.poll() is None:
                    proc.kill()


REPO = "BenBarron8006/gift-pricing-course"


def fetch(url: str, timeout: int, accept: str | None = None) -> bytes:
    """GET a URL. Some Windows Pythons (e.g. MSYS2's) can't verify GitHub's certificate; on
    Windows, fall back to PowerShell, which uses the system certificate store."""
    headers = {"User-Agent": "gift-course-app", **({"Accept": accept} if accept else {})}
    try:
        return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=timeout).read()
    except Exception as e:
        if os.name != "nt" or "CERTIFICATE" not in str(e).upper():
            raise
    fd, tmp = tempfile.mkstemp()
    os.close(fd)
    try:
        hdrs = "; ".join(f"'{k}' = '{v}'" for k, v in headers.items())
        cmd = (f"$ProgressPreference = 'SilentlyContinue'; "
               f"Invoke-WebRequest -UseBasicParsing -Uri '{url}' -Headers @{{ {hdrs} }} -OutFile '{tmp}' -TimeoutSec {timeout}")
        subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", cmd],
                       check=True, capture_output=True, timeout=timeout + 30,
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return Path(tmp).read_bytes()
    finally:
        os.unlink(tmp)


def self_update(log) -> None:
    """Pull the latest course from GitHub if it changed. Silent and skipped when offline."""
    stamp = ROOT / ".version"
    try:
        sha = fetch(f"https://api.github.com/repos/{REPO}/commits/main", 6, "application/vnd.github.sha").decode().strip()
        if stamp.exists() and stamp.read_text().strip() == sha:
            return
        data = fetch(f"https://codeload.github.com/{REPO}/zip/{sha}", 60)
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for info in z.infolist():
                rel = info.filename.split("/", 1)[1] if "/" in info.filename else ""
                if not rel or info.is_dir() or ".." in Path(rel).parts:
                    continue
                dest = ROOT / rel
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(z.read(info))
        stamp.write_text(sha)
        log(f"updated to {sha[:7]}")
    except Exception as e:  # offline, rate-limited, etc.: keep the current copy
        log(f"update skipped: {e}")


def find_browser() -> str | None:
    """Edge ships with Windows; Chrome works too. Either can open a bare app window."""
    local = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        os.path.join(local, r"Google\Chrome\Application\chrome.exe"),
    ]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    for name in ("msedge", "google-chrome", "chromium", "chrome"):
        if shutil.which(name):
            return shutil.which(name)
    return None


def already_running(port: int) -> bool:
    try:
        return urllib.request.urlopen(f"http://127.0.0.1:{port}/api/tutor/health", timeout=1).status == 200
    except Exception:
        return False


def run_app(port: int) -> None:
    """One window: start the server, open the course as its own app window, stop when it closes."""
    data_dir = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share") / "GiftPricingCourse"
    data_dir.mkdir(parents=True, exist_ok=True)
    logf = open(data_dir / "app.log", "a", encoding="utf-8", buffering=1)
    sys.stdout = sys.stderr = logf  # pythonw has no console
    log = lambda m: logf.write(time.strftime("%Y-%m-%d %H:%M:%S ") + m + "\n")
    url = f"http://localhost:{port}/"
    browser = find_browser()
    profile = data_dir / "window"
    args = [f"--app={url}", f"--user-data-dir={profile}", "--no-first-run", "--no-default-browser-check", "--window-size=1300,900"]
    if already_running(port):
        if browser:
            subprocess.Popen([browser, *args])
        return
    srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    log(f"serving {url}; claude: {claude_path()}; browser: {browser}")
    # Update in the background; changes show up the next time the app opens.
    threading.Thread(target=self_update, args=(log,), daemon=True).start()
    if browser:
        subprocess.Popen([browser, *args]).wait()
    else:
        import webbrowser
        webbrowser.open(url)
    # The browser process may exit early (handed off to another process), so the real signal
    # is the page's heartbeat: stop once no page has pinged for 90 seconds.
    while time.time() - LAST_SEEN[0] < 90:
        time.sleep(5)
    srv.shutdown()
    log("window closed, stopped")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--app", action="store_true", help="open as a desktop app window, update first, stop when it closes")
    args = ap.parse_args()
    if args.app:
        return run_app(args.port)
    if not claude_path():
        print("warning: `claude` not found on PATH; the tutor will say so until you install Claude Code.")
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=str(ROOT)))
    print(f"Course: http://localhost:{args.port}   (Ctrl+C to stop)")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
