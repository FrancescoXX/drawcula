#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PATH="${HOME}/.blood/bin:${PATH}"
if ! command -v blood >/dev/null 2>&1; then
  echo "blood is not on PATH. Install it, then re-run." >&2
  exit 1
fi
if ! command -v wasm-ld >/dev/null 2>&1; then
  echo "wasm-ld is required (install lld)." >&2
  exit 1
fi
blood build --target wasm32-unknown-unknown --emit cdylib -o web/drawcula.wasm
port="${PORT:-8080}"
echo "Drawcula preview: http://127.0.0.1:${port}/"
# Serve the player from web/, and the example sources from examples/.
# Example files stay outside web/ so the Blood compiler does not load them twice.
if command -v python3 >/dev/null 2>&1; then
  exec python3 - "$port" << 'PY'
import os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

port = int(sys.argv[1])
root = os.getcwd()
web = os.path.join(root, "web")
examples = os.path.join(root, "examples")

class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean.startswith("/examples/"):
            name = os.path.basename(clean)
            return os.path.join(examples, name)
        rel = clean.lstrip("/") or "index.html"
        return os.path.join(web, rel)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
PY
fi
exec node -e '
const http = require("http");
const fs = require("fs");
const path = require("path");
const web = path.join(process.cwd(), "web");
const examples = path.join(process.cwd(), "examples");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".blood": "text/plain; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".ttf": "font/ttf" };
http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  let file;
  if (url.startsWith("/examples/")) file = path.join(examples, path.basename(url));
  else file = path.join(web, url === "/" ? "index.html" : url);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(Number(process.argv[1]));
' "$port"
