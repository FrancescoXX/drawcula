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
mkdir -p web
blood build --target wasm32-unknown-unknown --emit cdylib -o web/drawcula.wasm
port="${PORT:-8080}"
echo "Drawcula preview: http://127.0.0.1:${port}/"
if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$port" --directory web
fi
exec node -e '
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.join(process.cwd(), "web");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm" };
http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  const file = path.join(root, url === "/" ? "index.html" : url);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(Number(process.argv[1]));
' "$port"
