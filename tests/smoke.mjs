import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(import.meta.url);
const pw = require("playwright-core");

const BASE = process.env.DRAWCULA_URL || "http://127.0.0.1:4173/";
const browsers = [
  ["chromium", pw.chromium],
  ["firefox", pw.firefox],
];

async function waitReady(page) {
  await page.waitForFunction(() => window.__drawculaReady === true, null, { timeout: 30000 });
}

async function run(name, launcher) {
  const browser = await launcher.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await context.addInitScript(() => { try { localStorage.clear(); } catch (err) {} });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  try {
    await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
    await waitReady(page);
    const defaults = await page.evaluate(() => ({
      intro: document.getElementById("intro-on").checked,
      shareHidden: document.getElementById("share-panel").hidden,
      tag: document.getElementById("share-tag").checked,
    }));
    if (defaults.intro || !defaults.shareHidden || defaults.tag) {
      throw new Error(`${name}: defaults changed (${JSON.stringify(defaults)})`);
    }
    await page.click("#play");
    await page.waitForTimeout(1200);
    const playing = await page.evaluate(() => ({
      label: document.getElementById("play").textContent,
      scrub: Number(document.getElementById("scrub").value),
    }));
    if (playing.label !== "Pause" || playing.scrub < 20) {
      throw new Error(`${name}: Play did not advance (${JSON.stringify(playing)})`);
    }
    await page.click("#play");
    await page.click('#theme-picker [data-theme="github-dark"]');
    const theme = await page.evaluate(() => document.getElementById("theme").value);
    if (theme !== "github-dark") throw new Error(`${name}: theme ${theme}`);
    await page.click("#export-more > summary");
    const [png] = await Promise.all([
      page.waitForEvent("download", { timeout: 20000 }),
      page.click("#png"),
    ]);
    if (png.suggestedFilename() !== "drawcula-frame.png") {
      throw new Error(`${name}: png ${png.suggestedFilename()}`);
    }
    await page.click("#copy-link");
    const href = page.url();
    if (!href.includes("#s=")) throw new Error(`${name}: share hash missing`);
    const shared = await context.newPage();
    await shared.goto(href, { waitUntil: "domcontentloaded" });
    await waitReady(shared);
    const title = await shared.evaluate(() => document.querySelector("[data-field='title']").value);
    if (title !== "longer.rs") throw new Error(`${name}: share reload title ${title}`);
    await shared.close();
    await page.click("#embed");
    const embed = await page.evaluate(() => document.getElementById("embed-script").value);
    if (!embed.includes("drawcula-player")) throw new Error(`${name}: embed snippet missing`);
    if (errors.length) throw new Error(`${name}: ${errors.join(" | ")}`);
    console.log(`smoke ${name}: ok`);
  } finally {
    await browser.close();
  }
}

async function ensureServer() {
  if (process.env.DRAWCULA_URL) return null;
  const child = spawn("python3", ["-m", "http.server", "4173", "--bind", "127.0.0.1", "--directory", "web"], {
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return child;
    } catch (err) { /* retry */ }
    await delay(150);
  }
  child.kill();
  throw new Error("preview server did not start");
}

const server = await ensureServer();
try {
  for (const [name, launcher] of browsers) await run(name, launcher);
} finally {
  if (server) server.kill();
}
