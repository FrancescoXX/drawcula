#!/usr/bin/env node
// Headless Drawcula renderer. Reads a project JSON or share link and writes MP4, GIF, or PNG.
"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..");
const THEMES = new Set([
  "vampire", "crypt", "parchment", "nosferatu", "midnight",
  "candlelight", "monokai", "github-dark", "github-light",
]);

function usage() {
  return `Usage: drawcula <project.json|share-link> -o <file.mp4|file.gif|file.png> [options]

Options:
  --preset 16:9|9:16|1:1   Frame shape. Overrides the project aspect.
  --theme <name>           vampire, nosferatu, midnight, crypt, candlelight, parchment, monokai, github-dark, github-light
  --audio on|off           MP4 soundtrack. on follows the project, or turns key sounds on if both are off. off writes a silent MP4.
  -o, --output <path>      Output path. The extension chooses MP4, GIF, or PNG.
  -h, --help               Show this help.
`;
}

function parseArgs(argv) {
  const opts = { input: null, output: null, preset: null, theme: null, audio: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "-o" || arg === "--output") opts.output = argv[++i];
    else if (arg === "--preset") opts.preset = argv[++i];
    else if (arg === "--theme") opts.theme = argv[++i];
    else if (arg === "--audio") opts.audio = argv[++i];
    else if (arg.startsWith("-")) throw new Error("unknown flag " + arg);
    else if (!opts.input) opts.input = arg;
    else throw new Error("unexpected argument " + arg);
  }
  return opts;
}

function decodeShare(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
}

function loadProject(input) {
  const hashAt = input.indexOf("#s=");
  if (hashAt >= 0) return decodeShare(input.slice(hashAt + 3));
  if (input.startsWith("#s=")) return decodeShare(input.slice(3));
  const file = path.resolve(input);
  if (!fs.existsSync(file)) throw new Error("could not read " + input);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function formatFromOutput(output) {
  const ext = path.extname(output).toLowerCase();
  if (ext === ".mp4") return "mp4";
  if (ext === ".gif") return "gif";
  if (ext === ".png") return "png";
  throw new Error("output must end in .mp4, .gif, or .png");
}

function contentType(file) {
  const ext = path.extname(file);
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".js") return "text/javascript; charset=utf-8";
  if (ext === ".wasm") return "application/wasm";
  if (ext === ".json") return "application/json";
  if (ext === ".css") return "text/css";
  return "application/octet-stream";
}

function startServer() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    const rel = url === "/" ? "/cli/render.html" : url;
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, { "content-type": contentType(file) });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/local/bin/google-chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.input) {
    process.stdout.write(usage());
    process.exit(opts.help ? 0 : 1);
  }
  if (!opts.output) throw new Error("pass -o with an output path");
  if (opts.preset && opts.preset !== "16:9" && opts.preset !== "9:16" && opts.preset !== "1:1") {
    throw new Error("preset must be 16:9, 9:16, or 1:1");
  }
  if (opts.theme && !THEMES.has(opts.theme)) throw new Error("unknown theme " + opts.theme);
  if (opts.audio && opts.audio !== "on" && opts.audio !== "off") throw new Error("--audio must be on or off");
  const format = formatFromOutput(opts.output);
  const project = loadProject(opts.input);
  const wasm = path.join(ROOT, "web", "drawcula.wasm");
  if (!fs.existsSync(wasm)) throw new Error("web/drawcula.wasm is missing. Run: blood build --target wasm32-unknown-unknown --emit cdylib -o web/drawcula.wasm");

  const executablePath = chromePath();
  if (!executablePath) throw new Error("Chrome or Chromium was not found. Set CHROME_PATH.");

  const server = await startServer();
  const port = server.address().port;
  const browser = await chromium.launch({
    executablePath,
    args: ["--no-sandbox", "--disable-gpu"],
  });
  try {
    const page = await browser.newPage();
    page.on("pageerror", (err) => {
      console.error(err);
    });
    await page.goto("http://127.0.0.1:" + port + "/cli/render.html", { waitUntil: "load" });
    const result = await page.evaluate(async ({ project, options }) => {
      return window.drawculaRender(project, options);
    }, {
      project,
      options: { format, preset: opts.preset, theme: opts.theme, audio: opts.audio },
    });
    fs.mkdirSync(path.dirname(path.resolve(opts.output)), { recursive: true });
    fs.writeFileSync(opts.output, Buffer.from(result.bytes));
    const audioNote = format === "mp4" ? (result.audio ? ", audio" : ", silent") : "";
    process.stdout.write(`Wrote ${opts.output} (${result.width}x${result.height}${audioNote})\n`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
