const SCRIPT_URL = document.currentScript?.src || new URL("embed.js", import.meta.url).href;
const BASE = new URL(".", SCRIPT_URL);

const THEME_IDS = {
  vampire: 0, crypt: 1, parchment: 2, nosferatu: 3, midnight: 4,
  candlelight: 5, monokai: 6, "github-dark": 7, "github-light": 8,
};

const LANGS = new Set([
  "blood", "rust", "javascript", "typescript", "python", "go",
  "c", "cpp", "java", "kotlin", "swift", "zig", "csharp", "php", "ruby",
  "sql", "bash", "html", "css", "json", "yaml", "toml", "markdown", "dockerfile",
]);

let wasmPromise = null;

function decodeState(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function normalizeStudio(raw) {
  if (!raw || !Array.isArray(raw.steps) || raw.steps.length === 0) {
    throw new Error("Animation JSON needs a steps array.");
  }
  return {
    theme: Object.prototype.hasOwnProperty.call(THEME_IDS, raw.theme) ? raw.theme : "vampire",
    aspect: raw.aspect === "9:16" || raw.aspect === "1:1" ? raw.aspect : "16:9",
    stepSec: Math.min(12, Math.max(1.5, Number(raw.stepSec) || 4.5)),
    typeFirst: raw.typeFirst !== false,
    glow: raw.glow !== false,
    drip: raw.drip !== false,
    embers: raw.embers !== false,
    fontPct: Math.min(160, Math.max(70, Number(raw.fontPct) || 100)),
    lineNumbers: raw.lineNumbers !== false,
    res: raw.res === "1080" ? "1080" : "720",
    watermark: raw.watermark !== false,
    chrome: raw.chrome === 1 || raw.chrome === 2 ? Number(raw.chrome) : 0,
    pad: Number.isFinite(Number(raw.pad)) ? Math.min(40, Math.max(0, Number(raw.pad))) : 16,
    bg: raw.bg === "solid" || raw.bg === "transparent" ? raw.bg : "gradient",
    radius: Number.isFinite(Number(raw.radius)) ? Math.min(28, Math.max(0, Number(raw.radius))) : 18,
    intro: raw.intro === true,
    outro: raw.outro === true,
    lower: raw.lower === true,
    cardStyle: raw.cardStyle === 1 || raw.cardStyle === 2 ? raw.cardStyle : 0,
    speed: Number.isFinite(Number(raw.speed)) ? Math.min(2, Math.max(0.5, Number(raw.speed))) : 1,
    cardTitle: String(raw.cardTitle || "").slice(0, 64),
    cardSubtitle: String(raw.cardSubtitle || "").slice(0, 80),
    handle: String(raw.handle || "").slice(0, 32),
    repo: String(raw.repo || "").slice(0, 80),
    steps: raw.steps.slice(0, 12).map((step) => ({
      lang: LANGS.has(step.lang) ? step.lang : "blood",
      title: String(step.title || "snippet").slice(0, 64),
      code: String(step.code || "").slice(0, 8000),
      diff: !!step.diff,
      callLine: Math.min(400, Math.max(0, Number(step.callLine) || 0)),
      callToken: String(step.callToken || "").slice(0, 48),
      callText: String(step.callText || "").slice(0, 80),
      caption: String(step.caption || "").slice(0, 72),
    })),
  };
}

function hashFrom(value) {
  const text = String(value || "");
  const hashAt = text.indexOf("#s=");
  if (hashAt >= 0) return text.slice(hashAt + 3);
  if (text.startsWith("s=")) return text.slice(2);
  return "";
}

async function configFromElement(el) {
  const inline = el.querySelector('script[type="application/json"]');
  if (inline && inline.textContent.trim()) return normalizeStudio(JSON.parse(inline.textContent));
  if (el.getAttribute("config")) return normalizeStudio(JSON.parse(el.getAttribute("config")));
  const src = el.getAttribute("src") || "";
  const srcHash = hashFrom(src);
  if (srcHash) return normalizeStudio(JSON.parse(decodeState(srcHash)));
  if (src) {
    const response = await fetch(src);
    if (!response.ok) throw new Error(`could not load ${src}`);
    return normalizeStudio(await response.json());
  }
  const pageHash = hashFrom(location.hash) || new URLSearchParams(location.search).get("s") || "";
  if (pageHash) return normalizeStudio(JSON.parse(decodeState(pageHash)));
  throw new Error("Give the player a share link or JSON config.");
}

function loadWasm() {
  if (!wasmPromise) {
    wasmPromise = fetch(new URL("drawcula.wasm", BASE)).then(async (response) => {
      if (!response.ok) throw new Error(`could not load drawcula.wasm (${response.status})`);
      const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {});
      const e = instance.exports;
      if (e.__wasm_call_ctors) e.__wasm_call_ctors();
      return e;
    });
  }
  return wasmPromise;
}

function writeBytes(e, str) {
  const bytes = new TextEncoder().encode(str);
  const ptr = e.blood_alloc(Math.max(bytes.length, 1), 16) >>> 0;
  if (!ptr) throw new Error("could not allocate snippet memory");
  new Uint8Array(e.memory.buffer, ptr, bytes.length).set(bytes);
  return { ptr, len: bytes.length };
}

class DrawculaPlayer extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; color: #f3ebe6; font: 14px/1.4 "Segoe UI", sans-serif; }
        .frame { background: #100c0e; border: 1px solid #3d2c32; border-radius: 4px; overflow: hidden; }
        canvas { display: block; width: 100%; height: auto; background: #0c060a; }
        .bar { display: flex; align-items: center; gap: 8px; padding: 8px; }
        button { appearance: none; border: 1px solid #3d2c32; background: #181214; color: #f3ebe6; border-radius: 4px; padding: 6px 10px; font: inherit; cursor: pointer; }
        button:focus-visible { outline: 2px solid #ff6b7d; outline-offset: 2px; }
        .status { color: #cbb6ba; }
        .error { color: #ffb3be; }
      </style>
      <div class="frame">
        <canvas width="1280" height="720"></canvas>
        <div class="bar">
          <button type="button" part="play">Play</button>
          <span class="status">Drawcula player</span>
        </div>
      </div>
    `;
    this.canvas = this.shadowRoot.querySelector("canvas");
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    this.playBtn = this.shadowRoot.querySelector("button");
    this.statusEl = this.shadowRoot.querySelector(".status");
    this.playBtn.addEventListener("click", () => this.toggle());
    this.visible = false;
    this.loaded = false;
    this.playing = false;
    this.timeMs = 0;
    this.durationMs = 0;
    this.lastTs = 0;
    this.reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  connectedCallback() {
    if (!("IntersectionObserver" in window)) {
      this.visible = true;
      this.ensureLoaded();
      return;
    }
    this.observer = new IntersectionObserver((entries) => {
      this.visible = entries.some((entry) => entry.isIntersecting);
      if (this.visible) this.ensureLoaded();
      else this.pause();
      if (this.visible && this.loaded && !this.reduceMotion && this.getAttribute("autoplay") !== "false") this.play();
    }, { threshold: 0.2 });
    this.observer.observe(this);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.pause();
  }

  async ensureLoaded() {
    if (this.loaded || this.loading) return;
    this.loading = true;
    this.statusEl.textContent = "Loading the player…";
    try {
      this.studio = await configFromElement(this);
      this.wasm = await loadWasm();
      this.handle = this.wasm.drawcula_init();
      this.sync();
      this.loaded = true;
      if (this.reduceMotion) {
        this.timeMs = this.durationMs;
        this.statusEl.textContent = "Ready. Motion is reduced, so playback waits for Play.";
      } else {
        this.statusEl.textContent = "Ready";
      }
      this.render();
      if (!this.reduceMotion && this.visible && this.getAttribute("autoplay") !== "false") this.play();
    } catch (err) {
      this.statusEl.textContent = err.message || String(err);
      this.statusEl.classList.add("error");
    } finally {
      this.loading = false;
    }
  }

  sync() {
    const e = this.wasm;
    const studio = this.studio;
    e.drawcula_studio_reset(this.handle);
    const stepMs = Math.round(Number(studio.stepSec) * 1000);
    e.drawcula_studio_config(
      this.handle,
      THEME_IDS[studio.theme] || 0,
      studio.aspect === "9:16" ? 1 : studio.aspect === "1:1" ? 2 : 0,
      stepMs,
      studio.typeFirst ? 1 : 0,
      (studio.glow ? 1 : 0) + (studio.drip ? 2 : 0) + (studio.embers ? 4 : 0),
    );
    e.drawcula_studio_look(this.handle, studio.fontPct >>> 0, studio.lineNumbers ? 1 : 0, studio.res === "1080" ? 1 : 0);
    e.drawcula_studio_frame(this.handle, studio.watermark ? 1 : 0, studio.chrome >>> 0, studio.pad >>> 0);
    if (e.drawcula_studio_style) {
      const bg = studio.bg === "solid" ? 1 : studio.bg === "transparent" ? 2 : 0;
      e.drawcula_studio_style(this.handle, bg, studio.radius >>> 0);
    }
    if (e.drawcula_studio_kit) {
      const pct = Math.round((Number(studio.speed) || 1) * 100);
      e.drawcula_studio_kit(this.handle, studio.intro ? 1 : 0, studio.outro ? 1 : 0, studio.lower ? 1 : 0, studio.cardStyle >>> 0, pct);
      const title = writeBytes(e, studio.cardTitle || "");
      const subtitle = writeBytes(e, studio.cardSubtitle || "");
      const author = writeBytes(e, studio.handle || "");
      const repo = writeBytes(e, studio.repo || "");
      e.drawcula_studio_credit(this.handle, title.ptr, title.len, subtitle.ptr, subtitle.len, author.ptr, author.len, repo.ptr, repo.len);
    }
    for (const step of studio.steps) {
      const lang = writeBytes(e, step.lang);
      const title = writeBytes(e, step.title || "snippet");
      const code = writeBytes(e, step.code || "");
      e.drawcula_studio_push(this.handle, lang.ptr, lang.len, title.ptr, title.len, code.ptr, code.len);
      const token = writeBytes(e, step.callToken || "");
      const note = writeBytes(e, step.callText || "");
      e.drawcula_studio_mark(this.handle, step.diff ? 1 : 0, step.callLine >>> 0, token.ptr, token.len, note.ptr, note.len);
      const caption = writeBytes(e, step.caption || "");
      e.drawcula_studio_caption(this.handle, caption.ptr, caption.len);
    }
    this.durationMs = e.drawcula_studio_duration_ms(this.handle);
    this.width = e.drawcula_studio_width(this.handle);
    this.height = e.drawcula_studio_height(this.handle);
    this.pixels = this.width * this.height * 4;
    this.ptr = e.blood_alloc(this.pixels + 8, 16) >>> 0;
    if (!this.ptr) throw new Error("could not allocate frame memory");
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  render() {
    if (!this.loaded) return;
    const e = this.wasm;
    const view = new DataView(e.memory.buffer);
    view.setUint32(this.ptr + this.pixels, this.width, true);
    view.setUint32(this.ptr + this.pixels + 4, this.height, true);
    e.drawcula_studio_render(this.handle, this.ptr, this.pixels + 8, this.timeMs >>> 0);
    const pixels = new Uint8ClampedArray(e.memory.buffer, this.ptr, this.pixels);
    this.ctx.putImageData(new ImageData(pixels, this.width, this.height), 0, 0);
  }

  play() {
    if (!this.loaded || this.playing) return;
    if (this.timeMs >= this.durationMs) this.timeMs = 0;
    this.playing = true;
    this.lastTs = 0;
    this.playBtn.textContent = "Pause";
    requestAnimationFrame((ts) => this.tick(ts));
  }

  pause() {
    this.playing = false;
    this.playBtn.textContent = "Play";
  }

  toggle() {
    if (!this.loaded) {
      this.ensureLoaded().then(() => this.play());
      return;
    }
    if (this.playing) this.pause();
    else this.play();
  }

  tick(ts) {
    if (!this.playing) return;
    if (!this.lastTs) this.lastTs = ts;
    this.timeMs = Math.min(this.durationMs, this.timeMs + (ts - this.lastTs));
    this.lastTs = ts;
    this.render();
    if (this.timeMs >= this.durationMs) {
      this.pause();
      return;
    }
    requestAnimationFrame((next) => this.tick(next));
  }
}

if (!customElements.get("drawcula-player")) customElements.define("drawcula-player", DrawculaPlayer);
