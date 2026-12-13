"""Serve the course locally and answer tutor questions through Claude Code.

    python tools/tutor_bridge.py            # then open http://localhost:8000
    python tools/tutor_bridge.py --port 8123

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
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODELS = {"haiku", "sonnet", "opus"}
MAX_BODY = 200_000
TIMEOUT_S = 180


def claude_path() -> str | None:
    return shutil.which("claude")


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


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--port", type=int, default=8000)
    args = ap.parse_args()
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
