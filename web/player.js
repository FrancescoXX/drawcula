const studioCanvas = document.getElementById("view");
const exampleCanvas = document.getElementById("example-view");
const studioCtx = studioCanvas.getContext("2d", { alpha: false });
const exampleCtx = exampleCanvas.getContext("2d", { alpha: false });
const playBtn = document.getElementById("play");
const scrub = document.getElementById("scrub");
const clock = document.getElementById("clock");
const exportBtn = document.getElementById("export");
const statusEl = document.getElementById("status");
const examplePlay = document.getElementById("example-play");
const exampleScrub = document.getElementById("example-scrub");
const exampleClock = document.getElementById("example-clock");
const exampleExport = document.getElementById("example-export");
const exampleStatus = document.getElementById("example-status");
const stepsEl = document.getElementById("steps");
const sourceCode = document.querySelector("#source-code code");
const sourceFile = document.getElementById("source-file");

const STORE_KEY = "drawcula-studio-v2";
const LANGS = [
  ["blood", "Blood"],
  ["rust", "Rust"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["python", "Python"],
  ["go", "Go"],
  ["c", "C"],
  ["cpp", "C++"],
  ["java", "Java"],
  ["kotlin", "Kotlin"],
  ["swift", "Swift"],
  ["zig", "Zig"],
  ["csharp", "C#"],
  ["php", "PHP"],
  ["ruby", "Ruby"],
  ["sql", "SQL"],
  ["bash", "Bash"],
  ["html", "HTML"],
  ["css", "CSS"],
  ["json", "JSON"],
  ["yaml", "YAML"],
  ["toml", "TOML"],
  ["markdown", "Markdown"],
  ["dockerfile", "Dockerfile"],
];

const THEMES = [
  { id: "vampire", label: "Vampire", bg: "#14080c", panel: "#1a0c12", ink: "#f4e8e2", kw: "#ff5a72" },
  { id: "nosferatu", label: "Nosferatu", bg: "#08080a", panel: "#121012", ink: "#e8e4e0", kw: "#ff7882" },
  { id: "midnight", label: "Midnight", bg: "#060a18", panel: "#0c1224", ink: "#e2eaf8", kw: "#78b4ff" },
  { id: "crypt", label: "Crypt", bg: "#070b14", panel: "#10182a", ink: "#e6eefc", kw: "#7ec8ff" },
  { id: "candlelight", label: "Candlelight", bg: "#faf2e2", panel: "#fffaf0", ink: "#302014", kw: "#a83e1c" },
  { id: "parchment", label: "Parchment", bg: "#f3e6d4", panel: "#fff8ee", ink: "#2a1a16", kw: "#9b2335" },
  { id: "monokai", label: "Monokai", bg: "#272822", panel: "#272822", ink: "#f8f8f2", kw: "#ff7ab0" },
  { id: "github-dark", label: "GitHub dark", bg: "#0d1117", panel: "#161b22", ink: "#e6edf3", kw: "#ff7b72" },
  { id: "github-light", label: "GitHub light", bg: "#f6f8fa", panel: "#ffffff", ink: "#1f2328", kw: "#cf222e" },
];

const THEME_IDS = {
  vampire: 0, crypt: 1, parchment: 2, nosferatu: 3, midnight: 4,
  candlelight: 5, monokai: 6, "github-dark": 7, "github-light": 8,
};

const DEFAULT_STUDIO = {
  theme: "vampire",
  aspect: "16:9",
  stepSec: 4.5,
  typeFirst: true,
  glow: true,
  drip: true,
  embers: true,
  fontPct: 100,
  lineNumbers: true,
  detectLang: true,
  res: "720",
  format: "mp4",
  gifFps: 12,
  keySounds: true,
  keyStyle: "soft",
  keyVolume: 42,
  music: false,
  musicVolume: 22,
  intro: false,
  outro: false,
  lower: false,
  cardStyle: 0,
  speed: 1,
  cardTitle: "",
  cardSubtitle: "",
  handle: "",
  repo: "",
  steps: [
    {
      lang: "rust",
      title: "longer.rs",
      code: "fn longer<'a>(x: &'a str, y: &'a str) -> &'a str {\n    if x.len() >= y.len() { x } else { y }\n}\n",
      diff: false,
      callLine: 2,
      callToken: "len",
      callText: "Compare the lengths",
      langLocked: true,
    },
    {
      lang: "blood",
      title: "longer.blood",
      code: "fn longer(x: str, y: str) -> view str {\n    if x.len() >= y.len() { x } else { y }\n}\n",
      diff: false,
      callLine: 0,
      callToken: "",
      callText: "",
      langLocked: true,
    },
  ],
};

const state = {
  wasm: null,
  handle: 0n,
  ptr: 0,
  ptrName: 0,
  mode: "studio",
  studio: cloneStudio(DEFAULT_STUDIO),
  scene: 0,
  timeMs: 0,
  durationMs: 0,
  playing: false,
  lastTs: 0,
  exporting: false,
  width: 1280,
  height: 720,
  lastExport: null,
};

const SCENES = [
  { title: "Hello text", file: "examples/01-hello.blood", name: "hello", group: "basics", duration: 4000 },
  { title: "Shapes and easing", file: "examples/02-shapes.blood", name: "shapes", group: "basics", duration: 4500 },
  { title: "Typing code", file: "examples/03-typing.blood", name: "typing", group: "basics", duration: 4500 },
  { title: "Token morph", file: "examples/04-morph.blood", name: "morph", group: "basics", duration: 5500 },
  { title: "Camera spotlight", file: "examples/05-camera.blood", name: "camera", group: "basics", duration: 5500 },
  { title: "Groups and arrows", file: "examples/06-groups.blood", name: "groups", group: "basics", duration: 4500 },
  { title: "Pulse opacity", file: "examples/09-pulse.blood", name: "pulse", group: "basics", duration: 4500 },
  { title: "Blood to WASM", file: "examples/07-wasm.blood", name: "wasm", group: "showcase", duration: 5500 },
  { title: "Title card", file: "examples/08-title.blood", name: "title", group: "showcase", duration: 4000 },
];

const preview = {
  worker: null,
  ready: false,
  failed: false,
  onScreen: true,
  frameWait: null,
  epoch: 0,
  waitEpoch: 0,
};
let stepsBuild = 0;
let themeBuild = 0;

function clampSpeed(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.min(2, Math.max(0.5, Math.round(n * 10) / 10));
}

function kitSpeedPct(studio) {
  return Math.round(clampSpeed(studio && studio.speed) * 100);
}

function cloneStudio(src) {
  return {
    theme: src.theme,
    aspect: src.aspect,
    stepSec: src.stepSec,
    typeFirst: src.typeFirst !== false,
    glow: src.glow !== false,
    drip: src.drip !== false,
    embers: src.embers !== false,
    fontPct: Number(src.fontPct) || 100,
    lineNumbers: src.lineNumbers !== false,
    detectLang: src.detectLang !== false,
    res: src.res === "1080" ? "1080" : "720",
    format: src.format === "webm" || src.format === "gif" ? src.format : "mp4",
  gifFps: [8, 12, 15].includes(Number(src.gifFps)) ? Number(src.gifFps) : 12,
  watermark: src.watermark !== false,
  chrome: src.chrome === 1 || src.chrome === 2 || src.chrome === "1" || src.chrome === "2" ? Number(src.chrome) : 0,
  pad: Number.isFinite(Number(src.pad)) ? Math.min(40, Math.max(0, Number(src.pad))) : 16,
  bg: src.bg === "solid" || src.bg === "transparent" ? src.bg : "gradient",
  radius: Number.isFinite(Number(src.radius)) ? Math.min(28, Math.max(0, Number(src.radius))) : 18,
  keySounds: src.keySounds !== false,
  keyStyle: src.keyStyle === "typewriter" ? "typewriter" : "soft",
  keyVolume: Number.isFinite(Number(src.keyVolume)) ? Math.min(100, Math.max(0, Number(src.keyVolume))) : 42,
  music: src.music === true,
  musicVolume: Number.isFinite(Number(src.musicVolume)) ? Math.min(100, Math.max(0, Number(src.musicVolume))) : 22,
  intro: src.intro === true,
  outro: src.outro === true,
  lower: src.lower === true,
  cardStyle: src.cardStyle === 1 || src.cardStyle === 2 || src.cardStyle === "1" || src.cardStyle === "2" ? Number(src.cardStyle) : 0,
  speed: clampSpeed(src.speed),
  cardTitle: String(src.cardTitle || "").slice(0, 64),
  cardSubtitle: String(src.cardSubtitle || "").slice(0, 80),
  handle: String(src.handle || "").slice(0, 32),
  repo: String(src.repo || "").slice(0, 80),
  steps: src.steps.map((step) => ({
      lang: step.lang,
      title: step.title,
      code: step.code,
      diff: !!step.diff,
      callLine: Number(step.callLine) || 0,
      callToken: step.callToken || "",
      callText: step.callText || "",
      caption: step.caption || "",
      langLocked: !!step.langLocked,
    })),
  };
}

function setStatus(text, isError) {
  const el = state.mode === "studio" ? statusEl : exampleStatus;
  el.textContent = text;
  el.classList.toggle("error", !!isError);
}

function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function themeId(name) {
  return Object.prototype.hasOwnProperty.call(THEME_IDS, name) ? THEME_IDS[name] : 0;
}

function bgId(name) {
  if (name === "solid") return 1;
  if (name === "transparent") return 2;
  return 0;
}

function hexRgb(hex) {
  const n = hex.replace("#", "");
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

function activeCanvas() {
  return state.mode === "studio" ? studioCanvas : exampleCanvas;
}

function activeCtx() {
  return state.mode === "studio" ? studioCtx : exampleCtx;
}

function writeBytes(str) {
  const bytes = new TextEncoder().encode(str);
  const ptr = state.wasm.blood_alloc(Math.max(bytes.length, 1), 16) >>> 0;
  if (!ptr) throw new Error("could not allocate snippet memory");
  new Uint8Array(state.wasm.memory.buffer, ptr, bytes.length).set(bytes);
  return { ptr, len: bytes.length };
}

function ensureBuffer(width, height) {
  const pixels = width * height * 4;
  if (state.ptr && state.bufPixels === pixels && state.width === width && state.height === height) return;
  state.ptr = state.wasm.blood_alloc(pixels + 8, 16) >>> 0;
  if (!state.ptr) throw new Error("could not allocate frame memory");
  state.bufPixels = pixels;
  state.width = width;
  state.height = height;
  const canvas = activeCanvas();
  canvas.width = width;
  canvas.height = height;
  const stage = document.getElementById("studio-stage");
  stage.classList.toggle("portrait", state.mode === "studio" && height > width);
  stage.classList.toggle("square", state.mode === "studio" && height === width);
}

function tagFrame() {
  const view = new DataView(state.wasm.memory.buffer);
  view.setUint32(state.ptr + state.bufPixels, state.width, true);
  view.setUint32(state.ptr + state.bufPixels + 4, state.height, true);
}

function syncStudio() {
  const e = state.wasm;
  e.drawcula_studio_reset(state.handle);
  const stepMs = Math.round(Number(state.studio.stepSec) * 1000);
  e.drawcula_studio_config(
    state.handle,
    themeId(state.studio.theme),
    state.studio.aspect === "9:16" ? 1 : state.studio.aspect === "1:1" ? 2 : 0,
    stepMs,
    state.studio.typeFirst ? 1 : 0,
    (state.studio.glow ? 1 : 0) + (state.studio.drip ? 2 : 0) + (state.studio.embers ? 4 : 0),
  );
  e.drawcula_studio_look(state.handle, state.studio.fontPct >>> 0, state.studio.lineNumbers ? 1 : 0, state.studio.res === "1080" ? 1 : 0);
  e.drawcula_studio_frame(state.handle, state.studio.watermark ? 1 : 0, state.studio.chrome >>> 0, state.studio.pad >>> 0);
  if (e.drawcula_studio_style) e.drawcula_studio_style(state.handle, bgId(state.studio.bg), state.studio.radius >>> 0);
  if (e.drawcula_studio_kit) {
    e.drawcula_studio_kit(
      state.handle,
      state.studio.intro ? 1 : 0,
      state.studio.outro ? 1 : 0,
      state.studio.lower ? 1 : 0,
      state.studio.cardStyle >>> 0,
      kitSpeedPct(state.studio),
    );
    const title = writeBytes(state.studio.cardTitle || "");
    const subtitle = writeBytes(state.studio.cardSubtitle || "");
    const handle = writeBytes(state.studio.handle || "");
    const repo = writeBytes(state.studio.repo || "");
    e.drawcula_studio_credit(state.handle, title.ptr, title.len, subtitle.ptr, subtitle.len, handle.ptr, handle.len, repo.ptr, repo.len);
  }
  for (const step of state.studio.steps) {
    const lang = writeBytes(step.lang);
    const title = writeBytes(step.title || "snippet");
    const code = writeBytes(step.code || "");
    e.drawcula_studio_push(state.handle, lang.ptr, lang.len, title.ptr, title.len, code.ptr, code.len);
    const token = writeBytes(step.callToken || "");
    const note = writeBytes(step.callText || "");
    e.drawcula_studio_mark(state.handle, step.diff ? 1 : 0, step.callLine >>> 0, token.ptr, token.len, note.ptr, note.len);
    const caption = writeBytes(step.caption || "");
    e.drawcula_studio_caption(state.handle, caption.ptr, caption.len);
  }
  state.durationMs = e.drawcula_studio_duration_ms(state.handle);
  ensureBuffer(e.drawcula_studio_width(state.handle), e.drawcula_studio_height(state.handle));
}

function previewActive() {
  return preview.ready && !preview.failed && !state.exporting;
}

function postPreview(message) {
  if (!preview.worker || preview.failed) return;
  if (message.type !== "visible" && message.type !== "halt") preview.epoch += 1;
  preview.worker.postMessage(Object.assign({ epoch: preview.epoch }, message));
}

function syncPreview() {
  if (!previewActive()) return;
  if (state.mode === "studio") {
    postPreview({ type: "studio", studio: state.studio, timeMs: state.timeMs, playing: state.playing });
  } else {
    postPreview({ type: "scene", scene: state.scene, timeMs: state.timeMs, playing: state.playing });
  }
}

function applyPreviewFrame(msg) {
  if (state.exporting) return;
  if (typeof msg.epoch === "number" && msg.epoch < preview.epoch) {
    if (msg.bitmap) msg.bitmap.close();
    return;
  }
  const canvas = activeCanvas();
  const ctx = activeCtx();
  if (canvas.width !== msg.width || canvas.height !== msg.height) {
    canvas.width = msg.width;
    canvas.height = msg.height;
  }
  state.width = msg.width;
  state.height = msg.height;
  const stage = document.getElementById("studio-stage");
  if (stage) {
    stage.classList.toggle("portrait", state.mode === "studio" && msg.height > msg.width);
    stage.classList.toggle("square", state.mode === "studio" && msg.height === msg.width);
  }
  ctx.drawImage(msg.bitmap, 0, 0);
  msg.bitmap.close();
  state.timeMs = msg.timeMs;
  state.durationMs = msg.durationMs;
  const dur = state.durationMs || 1;
  const bar = state.mode === "studio" ? scrub : exampleScrub;
  const label = state.mode === "studio" ? clock : exampleClock;
  const nextBar = String(Math.round((state.timeMs / dur) * 1000));
  if (bar.value !== nextBar) bar.value = nextBar;
  const nextClock = `${formatTime(state.timeMs)} / ${formatTime(state.durationMs)}`;
  if (label.textContent !== nextClock) label.textContent = nextClock;
  const total = document.getElementById("total-duration");
  if (total && state.mode === "studio") total.textContent = formatTime(state.durationMs);
  if (preview.frameWait && (typeof msg.epoch !== "number" || msg.epoch >= preview.waitEpoch)) {
    const done = preview.frameWait;
    preview.frameWait = null;
    done();
  }
}

function waitPreviewFrame() {
  if (!previewActive()) return Promise.resolve();
  preview.waitEpoch = preview.epoch;
  return new Promise((resolve) => {
    preview.frameWait = resolve;
    setTimeout(resolve, 8000);
  });
}

function previewIsVisible() {
  return !document.hidden && preview.onScreen;
}

function updatePreviewVisibility() {
  if (!preview.worker || preview.failed) return;
  const visible = previewIsVisible();
  postPreview({ type: "visible", visible });
  if (!visible) {
    postPreview({ type: "halt" });
    stopPreviewAudio();
    return;
  }
  if (state.playing && previewActive() && !state.exporting) {
    postPreview({ type: "play" });
    startPreviewAudio();
  }
}

function startPreviewWorker() {
  return new Promise((resolve, reject) => {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
      reject(new Error("preview worker unavailable"));
      return;
    }
    const worker = new Worker("preview-worker.js");
    preview.worker = worker;
    const timer = setTimeout(() => {
      preview.failed = true;
      worker.terminate();
      if (preview.worker === worker) preview.worker = null;
      reject(new Error("preview worker timed out"));
    }, 20000);
    worker.onmessage = (ev) => {
      const msg = ev.data || {};
      if (msg.type === "ready") {
        preview.ready = true;
        clearTimeout(timer);
        resolve();
        return;
      }
      if (msg.type === "frame") {
        applyPreviewFrame(msg);
        return;
      }
      if (msg.type === "ended") {
        if (typeof msg.epoch === "number" && msg.epoch < preview.epoch) return;
        state.playing = false;
        state.timeMs = msg.timeMs;
        state.durationMs = msg.durationMs;
        playLabel();
        stopPreviewAudio();
        return;
      }
      if (msg.type === "error") {
        preview.failed = true;
        clearTimeout(timer);
        if (!preview.ready) reject(new Error(msg.message || "preview worker failed"));
        else {
          ensureMainWasm().then(() => {
            if (state.mode === "studio") syncStudio();
            renderMain();
            if (state.playing) requestAnimationFrame(tick);
          }).catch(showBootError);
        }
      }
    };
    worker.onerror = (ev) => {
      preview.failed = true;
      clearTimeout(timer);
      const message = ev.message || "preview worker failed";
      if (!preview.ready) {
        reject(new Error(message));
        return;
      }
      ensureMainWasm().then(() => {
        if (state.mode === "studio") syncStudio();
        renderMain();
        if (state.playing) requestAnimationFrame(tick);
      }).catch(showBootError);
    };
  });
}

function render() {
  if (previewActive()) {
    syncPreview();
    return;
  }
  renderMain();
}

function renderMain() {
  const e = state.wasm;
  if (!e) return;
  const canvas = activeCanvas();
  const ctx = activeCtx();
  if (state.mode === "studio") {
    tagFrame();
    e.drawcula_studio_render(state.handle, state.ptr, state.bufPixels + 8, state.timeMs >>> 0);
  } else {
    ensureBuffer(e.drawcula_width(), e.drawcula_height());
    tagFrame();
    e.drawcula_render(state.handle, state.ptr, state.bufPixels + 8, state.timeMs >>> 0, state.scene >>> 0);
  }
  const pixels = new Uint8ClampedArray(e.memory.buffer, state.ptr, state.width * state.height * 4);
  if (state.mode === "studio" && state.studio.bg === "transparent") {
    const shown = new Uint8ClampedArray(pixels);
    const theme = THEMES.find((item) => item.id === state.studio.theme) || THEMES[0];
    const fill = state.exporting ? hexRgb(theme.bg) : null;
    for (let i = 0; i < shown.length; i += 4) {
      if (shown[i + 3] === 0) {
        if (fill) {
          shown[i] = fill[0];
          shown[i + 1] = fill[1];
          shown[i + 2] = fill[2];
        } else {
          const p = i / 4;
          const x = p % state.width;
          const y = Math.floor(p / state.width);
          const on = ((x >> 3) + (y >> 3)) & 1;
          shown[i] = on ? 42 : 24;
          shown[i + 1] = on ? 42 : 24;
          shown[i + 2] = on ? 46 : 26;
        }
        shown[i + 3] = 255;
      }
    }
    ctx.putImageData(new ImageData(shown, state.width, state.height), 0, 0);
  } else {
    ctx.putImageData(new ImageData(pixels, state.width, state.height), 0, 0);
  }
  const dur = state.durationMs || 1;
  const bar = state.mode === "studio" ? scrub : exampleScrub;
  const label = state.mode === "studio" ? clock : exampleClock;
  bar.value = String(Math.round((state.timeMs / dur) * 1000));
  label.textContent = `${formatTime(state.timeMs)} / ${formatTime(state.durationMs)}`;
  const total = document.getElementById("total-duration");
  if (total && state.mode === "studio") total.textContent = formatTime(state.durationMs);
}

function tick(ts) {
  if (!state.playing) return;
  if (document.hidden) {
    state.lastTs = 0;
    return;
  }
  if (!state.lastTs) state.lastTs = ts;
  const dt = ts - state.lastTs;
  if (!state.exporting && dt < 32) {
    requestAnimationFrame(tick);
    return;
  }
  state.lastTs = ts;
  state.timeMs = Math.min(state.durationMs, state.timeMs + dt);
  render();
  if (state.timeMs >= state.durationMs) {
    state.playing = false;
    playLabel();
    stopPreviewAudio();
    return;
  }
  requestAnimationFrame(tick);
}

function stopPreviewAudio() {
  if (window.DrawculaAudio) DrawculaAudio.stopPreview();
}

function startPreviewAudio() {
  if (state.mode !== "studio" || !window.DrawculaAudio || DrawculaAudio.isMuted()) return;
  try {
    const started = DrawculaAudio.startPreview(state.studio, state.timeMs, state.durationMs);
    if (started === false && DrawculaAudio.wantsAudio(state.studio)) {
      setStatus("Preview sound is unavailable in this browser. The animation still plays.", true);
    }
  } catch (err) {
    setStatus("Preview sound is unavailable in this browser. The animation still plays.", true);
  }
}

function soundLabel() {
  const btn = document.getElementById("sound");
  if (!btn) return;
  const muted = !window.DrawculaAudio || DrawculaAudio.isMuted();
  btn.textContent = muted ? "Sound off" : "Sound on";
  btn.setAttribute("aria-pressed", muted ? "false" : "true");
}

function playLabel() {
  const btn = state.mode === "studio" ? playBtn : examplePlay;
  btn.textContent = state.playing ? "Pause" : "Play";
}

function playPause() {
  if (state.exporting) return;
  if (autoplayArmed) {
    cancelAutoplay();
    startPreviewPlayback();
    return;
  }
  if (state.timeMs >= state.durationMs) state.timeMs = 0;
  state.playing = !state.playing;
  state.lastTs = 0;
  playLabel();
  if (state.playing) {
    startPreviewAudio();
    if (previewActive()) postPreview({ type: "play" });
    else requestAnimationFrame(tick);
  } else {
    stopPreviewAudio();
    if (previewActive()) postPreview({ type: "pause" });
  }
}

function readName(fn, index) {
  const buf = new Uint8Array(state.wasm.memory.buffer, state.ptrName, 96);
  const n = fn(index, state.ptrName, 96);
  return new TextDecoder().decode(buf.subarray(0, n));
}

function persist() {
  const payload = JSON.stringify(state.studio);
  localStorage.setItem(STORE_KEY, payload);
  const hash = "#s=" + encodeState(payload);
  if (location.hash !== hash) history.replaceState(null, "", hash);
}

function encodeState(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeState(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function loadStudio() {
  try {
    if (location.hash.startsWith("#s=")) {
      return normalizeStudio(JSON.parse(decodeState(location.hash.slice(3))));
    }
    const saved = localStorage.getItem(STORE_KEY);
    if (saved) return normalizeStudio(JSON.parse(saved));
  } catch (err) {
    console.error(err);
  }
  return cloneStudio(DEFAULT_STUDIO);
}

function normalizeStudio(raw) {
  const base = cloneStudio(DEFAULT_STUDIO);
  if (!raw || !Array.isArray(raw.steps) || raw.steps.length === 0) return base;
  const langs = new Set(LANGS.map((pair) => pair[0]));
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
    detectLang: raw.detectLang !== false,
    res: raw.res === "1080" ? "1080" : "720",
    format: raw.format === "webm" || raw.format === "gif" ? raw.format : "mp4",
    gifFps: [8, 12, 15].includes(Number(raw.gifFps)) ? Number(raw.gifFps) : 12,
    watermark: raw.watermark !== false,
    chrome: raw.chrome === 1 || raw.chrome === 2 ? raw.chrome : 0,
    pad: Number.isFinite(Number(raw.pad)) ? Math.min(40, Math.max(0, Number(raw.pad))) : 16,
    bg: raw.bg === "solid" || raw.bg === "transparent" ? raw.bg : "gradient",
    radius: Number.isFinite(Number(raw.radius)) ? Math.min(28, Math.max(0, Number(raw.radius))) : 18,
    keySounds: raw.keySounds !== false,
    keyStyle: raw.keyStyle === "typewriter" ? "typewriter" : "soft",
    keyVolume: Number.isFinite(Number(raw.keyVolume)) ? Math.min(100, Math.max(0, Number(raw.keyVolume))) : 42,
    music: raw.music === true,
    musicVolume: Number.isFinite(Number(raw.musicVolume)) ? Math.min(100, Math.max(0, Number(raw.musicVolume))) : 22,
    intro: raw.intro === true,
    outro: raw.outro === true,
    lower: raw.lower === true,
    cardStyle: raw.cardStyle === 1 || raw.cardStyle === 2 ? raw.cardStyle : 0,
    speed: clampSpeed(raw.speed),
    cardTitle: String(raw.cardTitle || "").slice(0, 64),
    cardSubtitle: String(raw.cardSubtitle || "").slice(0, 80),
    handle: String(raw.handle || "").slice(0, 32),
    repo: String(raw.repo || "").slice(0, 80),
    steps: raw.steps.slice(0, 12).map((step) => ({
      lang: langs.has(step.lang) ? step.lang : "blood",
      title: String(step.title || "snippet").slice(0, 64),
      code: String(step.code || "").slice(0, 8000),
      diff: !!step.diff,
      callLine: Math.min(400, Math.max(0, Number(step.callLine) || 0)),
      callToken: String(step.callToken || "").slice(0, 48),
      callText: String(step.callText || "").slice(0, 80),
      caption: String(step.caption || "").slice(0, 72),
      langLocked: !!step.langLocked,
    })),
  };
}

function languageFromName(filename) {
  const name = String(filename || "").toLowerCase();
  if (name.endsWith(".blood")) return "blood";
  if (name.endsWith(".rs")) return "rust";
  if (name.endsWith(".ts") || name.endsWith(".tsx")) return "typescript";
  if (name.endsWith(".js") || name.endsWith(".jsx") || name.endsWith(".mjs")) return "javascript";
  if (name.endsWith(".py")) return "python";
  if (name.endsWith(".go")) return "go";
  if (name.endsWith(".c") || name.endsWith(".h")) return "c";
  if (name.endsWith(".cpp") || name.endsWith(".cc") || name.endsWith(".cxx") || name.endsWith(".hpp")) return "cpp";
  if (name.endsWith(".java")) return "java";
  if (name.endsWith(".kt") || name.endsWith(".kts")) return "kotlin";
  if (name.endsWith(".swift")) return "swift";
  if (name.endsWith(".zig")) return "zig";
  if (name.endsWith(".cs")) return "csharp";
  if (name.endsWith(".php")) return "php";
  if (name.endsWith(".rb")) return "ruby";
  if (name.endsWith(".sql")) return "sql";
  if (name.endsWith(".sh") || name.endsWith(".bash")) return "bash";
  if (name.endsWith(".html") || name.endsWith(".htm")) return "html";
  if (name.endsWith(".css")) return "css";
  if (name.endsWith(".json")) return "json";
  if (name.endsWith(".yml") || name.endsWith(".yaml")) return "yaml";
  if (name.endsWith(".toml")) return "toml";
  if (name.endsWith(".md") || name.endsWith(".markdown")) return "markdown";
  if (name === "dockerfile" || name.endsWith("/dockerfile") || name.endsWith(".dockerfile")) return "dockerfile";
  return "";
}

function titleForLang(lang) {
  const ext = {
    blood: "blood", rust: "rs", javascript: "js", typescript: "ts", python: "py", go: "go",
    c: "c", cpp: "cpp", java: "java", kotlin: "kt", swift: "swift", zig: "zig", csharp: "cs",
    php: "php", ruby: "rb", sql: "sql", bash: "sh", html: "html", css: "css", json: "json",
    yaml: "yml", toml: "toml", markdown: "md", dockerfile: "Dockerfile",
  };
  if (lang === "dockerfile") return "Dockerfile";
  return `snippet.${ext[lang] || "txt"}`;
}

function detectLanguage(code, filename) {
  const src = String(code || "");
  const scores = {
    blood: 0, rust: 0, javascript: 0, typescript: 0, python: 0, go: 0,
    c: 0, cpp: 0, java: 0, kotlin: 0, swift: 0, zig: 0, csharp: 0, php: 0, ruby: 0,
    sql: 0, bash: 0, html: 0, css: 0, json: 0, yaml: 0, toml: 0, markdown: 0, dockerfile: 0,
  };
  if (/\bpub fn\b/.test(src) || /\bview str\b/.test(src) || /\bfails \{/.test(src)) scores.blood += 4;
  if (/\bfn\b/.test(src) && /\blet\b/.test(src) && !/\bfunction\b/.test(src)) scores.blood += 1;
  if (/\bfn\b/.test(src) && (/&'?[a-z]/.test(src) || /println!/.test(src) || /->\s*&/.test(src))) scores.rust += 4;
  if (/\blet mut\b/.test(src) || /\bimpl\b/.test(src)) scores.rust += 2;
  if (/\bpackage\s+\w+/.test(src) || /\bfunc\s+\w+/.test(src) || /:=/.test(src)) scores.go += 4;
  if (/^\s*def\s+\w+/m.test(src) || (/^\s*import\s+\w+/m.test(src) && /:\s*$/m.test(src))) scores.python += 3;
  if (/\bprint\(/.test(src) && !/\bconsole\./.test(src) && !/\bfn\b/.test(src)) scores.python += 3;
  if (/\binterface\b/.test(src) || /:\s*(string|number|boolean)\b/.test(src)) scores.typescript += 3;
  if (/\bfunction\b/.test(src) || /\bconsole\.log\b/.test(src) || /\bconst\b/.test(src)) scores.javascript += 2;
  if (/#include\s*[<"]/.test(src) || /\bint\s+main\s*\(/.test(src)) scores.c += 4;
  if (/\bstd::/.test(src) || /#include\s*<iostream>/.test(src) || /\bcout\b/.test(src)) scores.cpp += 4;
  if (/\bpublic\s+class\b/.test(src) || /\bSystem\.out\.print/.test(src)) scores.java += 4;
  if (/\bfun\s+main\b/.test(src) || (/\bprintln\(/.test(src) && /\bfun\b/.test(src))) scores.kotlin += 4;
  if (/\bfunc\s+\w+/.test(src) && (/\bimport\s+Foundation\b/.test(src) || /\blet\b/.test(src) || /\bvar\b/.test(src))) scores.swift += 3;
  if (/\bpub\s+fn\s+main\b/.test(src) && /@import\(/.test(src)) scores.zig += 5;
  if (/\busing\s+System\b/.test(src) || /\bConsole\.Write/.test(src)) scores.csharp += 4;
  if (/<\?php/.test(src) || /\becho\s+["']/.test(src)) scores.php += 4;
  if (/^\s*def\s+\w+/m.test(src) && (/\bend\b/.test(src) || /\bputs\b/.test(src))) scores.ruby += 4;
  if (/\bSELECT\b/i.test(src) && /\bFROM\b/i.test(src)) scores.sql += 4;
  if (/^#!.*\b(ba)?sh\b/m.test(src) || /^\s*echo\s+/m.test(src)) scores.bash += 3;
  if (/<!DOCTYPE html>/i.test(src) || /<html[\s>]/i.test(src) || /<\/[a-z]+>/i.test(src)) scores.html += 4;
  if (/[.#]?[a-z-]+\s*\{[^}]*:[^}]*;/.test(src)) scores.css += 3;
  if (/^\s*[\{\[]/.test(src) && /"\s*:/.test(src)) scores.json += 4;
  if (/^---\s*$/m.test(src) || (/^\s*[\w-]+:\s+\S/m.test(src) && !/[{};]/.test(src))) scores.yaml += 3;
  if (/^\s*\[[\w.-]+\]\s*$/m.test(src) || /^\s*[\w.-]+\s*=\s*.+$/m.test(src) && !/\b(fn|func|def|function)\b/.test(src)) scores.toml += 3;
  if (/^#{1,6}\s+\S/m.test(src) || /^```/m.test(src)) scores.markdown += 4;
  if (/^\s*FROM\s+\S+/m.test(src) && /^\s*(RUN|CMD|COPY|WORKDIR)\b/m.test(src)) scores.dockerfile += 5;
  let best = "";
  let score = 0;
  for (const [lang, value] of Object.entries(scores)) {
    if (value > score) {
      best = lang;
      score = value;
    }
  }
  if (score >= 3) return best;
  return languageFromName(filename) || best;
}

function retitleIfStale(step) {
  const named = languageFromName(step.title);
  if (named && named !== step.lang) step.title = titleForLang(step.lang);
}

function clearStaleMarks(step) {
  const lines = String(step.code || "").split("\n");
  const lineGone = step.callLine > lines.length;
  const tokenGone = step.callToken && !String(step.code || "").includes(step.callToken);
  if (lineGone || tokenGone) {
    step.callLine = 0;
    step.callToken = "";
    step.callText = "";
  }
}

function applyDetectedLang(step, select) {
  if (!state.studio.detectLang || step.langLocked) return;
  const guess = detectLanguage(step.code, step.title);
  if (!guess || guess === step.lang) {
    clearStaleMarks(step);
    return;
  }
  step.lang = guess;
  if (select) select.value = guess;
  retitleIfStale(step);
  clearStaleMarks(step);
}

function isStarterStudio() {
  const steps = state.studio.steps;
  const demo = DEFAULT_STUDIO.steps;
  if (steps.length !== demo.length) return false;
  return steps.every((step, index) => step.code === demo[index].code && step.title === demo[index].title);
}

function replayStudio() {
  state.timeMs = 0;
  const already = state.playing;
  state.playing = true;
  state.lastTs = 0;
  playLabel();
  startPreviewAudio();
  if (previewActive()) {
    syncPreview();
    return;
  }
  if (!already) requestAnimationFrame(tick);
}

function snippetFromPaste(text) {
  const code = String(text || "").slice(0, 8000);
  const lang = state.studio.detectLang ? (detectLanguage(code, "") || "blood") : "blood";
  return {
    lang,
    title: titleForLang(lang),
    code,
    diff: false,
    callLine: 0,
    callToken: "",
    callText: "",
    caption: "",
    langLocked: false,
  };
}

function looksLikeUnifiedDiff(text) {
  const src = String(text || "");
  return /(^|\n)diff --git /.test(src) || (/(^|\n)--- /.test(src) && /(^|\n)\+\+\+ /.test(src) && /(^|\n)@@ /.test(src));
}

function parseUnifiedDiff(text) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  let file = "";
  const before = [];
  const after = [];
  let inHunk = false;
  for (const line of lines) {
    if (line.startsWith("+++ ")) {
      file = line.slice(4).trim().replace(/^b\//, "").split("\t")[0];
      continue;
    }
    if (line.startsWith("--- ") || line.startsWith("diff ") || line.startsWith("index ") || line.startsWith("new file") || line.startsWith("deleted file")) continue;
    if (line.startsWith("@@")) {
      inHunk = true;
      continue;
    }
    if (!inHunk || line.startsWith("\\")) continue;
    if (line.startsWith("+")) after.push(line.slice(1));
    else if (line.startsWith("-")) before.push(line.slice(1));
    else if (line.startsWith(" ")) {
      before.push(line.slice(1));
      after.push(line.slice(1));
    }
  }
  if (!inHunk || (before.length === 0 && after.length === 0)) return null;
  const name = file.split("/").pop() || "snippet";
  const lang = languageFromName(name) || detectLanguage(after.join("\n"), name) || "blood";
  return {
    before: {
      lang,
      title: name,
      code: `${before.join("\n")}\n`,
      diff: false,
      callLine: 0,
      callToken: "",
      callText: "",
      caption: "Before",
      langLocked: true,
    },
    after: {
      lang,
      title: name,
      code: `${after.join("\n")}\n`,
      diff: true,
      callLine: 0,
      callToken: "",
      callText: "",
      caption: "After",
      langLocked: true,
    },
  };
}

function applyUnifiedDiff(text) {
  const parsed = parseUnifiedDiff(text);
  if (!parsed) return false;
  state.studio.steps = [parsed.before, parsed.after];
  return true;
}

function syncGutter(card, step) {
  const gutter = card.querySelector(".line-gutter");
  if (!gutter) return;
  const lines = String(step.code || "").split("\n");
  const count = Math.max(1, lines.length - (String(step.code || "").endsWith("\n") ? 1 : 0));
  gutter.innerHTML = "";
  for (let n = 1; n <= count; n++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = step.callLine === n ? "line-no on" : "line-no";
    btn.dataset.line = String(n);
    btn.title = `Add a callout on line ${n}`;
    btn.setAttribute("aria-label", `Add a callout on line ${n}`);
    btn.textContent = String(n);
    btn.addEventListener("click", () => {
      if (step.callLine === n && step.callText) {
        step.callLine = 0;
        step.callToken = "";
        step.callText = "";
      } else {
        step.callLine = n;
      }
      renderSteps();
      studioChanged(false);
      const cardNow = stepsEl.querySelectorAll(".step")[state.studio.steps.indexOf(step)];
      const more = cardNow && cardNow.querySelector(".step-more");
      if (more && step.callLine === n) more.open = true;
      const note = cardNow && cardNow.querySelector('[data-field="call-text"]');
      if (note && step.callLine === n) note.focus();
    });
    gutter.appendChild(btn);
  }
}

function renderSteps() {
  stepsBuild += 1;
  stepsEl.innerHTML = "";
  state.studio.steps.forEach((step, index) => appendStepCard(step, index));
}

async function renderStepsProgressive() {
  const token = ++stepsBuild;
  stepsEl.innerHTML = "";
  for (let index = 0; index < state.studio.steps.length; index++) {
    if (token !== stepsBuild) return;
    appendStepCard(state.studio.steps[index], index);
    await yieldToMain();
  }
}

function appendStepCard(step, index) {
    const card = document.createElement("div");
    card.className = "step";
    const options = LANGS.map(([id, label]) => `<option value="${id}" ${step.lang === id ? "selected" : ""}>${label}</option>`).join("");
    card.innerHTML = `
      <div class="step-bar">
        <strong>Snippet ${index + 1}</strong>
        <div class="step-tools">
          <button type="button" data-act="up" ${index === 0 ? "disabled" : ""}>Up</button>
          <button type="button" data-act="down" ${index === state.studio.steps.length - 1 ? "disabled" : ""}>Down</button>
          <button type="button" data-act="remove" ${state.studio.steps.length === 1 ? "disabled" : ""}>Remove</button>
        </div>
      </div>
      <div class="step-fields">
        <label class="field">Language
          <select data-field="lang">${options}</select>
        </label>
        <label class="field">File name
          <input data-field="title" value="" title="Filename on the code window">
        </label>
      </div>
      <label class="field">Code
        <div class="code-edit">
          <div class="line-gutter" aria-label="Line numbers. Click a line to add a callout."></div>
          <textarea data-field="code" spellcheck="false"></textarea>
        </div>
      </label>
      <details class="fold step-more">
        <summary>Diff, callout, and caption</summary>
        <div class="fold-body">
          <label class="field">Caption
            <input data-field="caption" value="" title="Optional caption shown above the code card">
          </label>
          <label class="toggle"><input data-field="diff" type="checkbox" ${index === 0 ? "disabled" : ""} title="Show this step as a diff against the previous snippet"> Show as diff</label>
          <div class="callout-row">
            <label class="field">Callout note
              <input data-field="call-text" title="Short note shown next to the selected line">
            </label>
            <label class="field">Callout token
              <input data-field="call-token" title="Optional word on the line for the arrow to point at">
            </label>
          </div>
        </div>
      </details>
    `;
    card.querySelector('[data-field="title"]').value = step.title;
    card.querySelector('[data-field="caption"]').value = step.caption || "";
    card.querySelector('[data-field="code"]').value = step.code;
    syncGutter(card, step);
    card.querySelector('[data-field="diff"]').checked = !!step.diff && index > 0;
    card.querySelector('[data-field="call-token"]').value = step.callToken || "";
    card.querySelector('[data-field="call-text"]').value = step.callText || "";
    const langSelect = card.querySelector('[data-field="lang"]');
    langSelect.classList.toggle("blood-word", step.lang === "blood");
    langSelect.addEventListener("change", (ev) => {
      step.lang = ev.target.value;
      step.langLocked = true;
      langSelect.classList.toggle("blood-word", step.lang === "blood");
      studioChanged(false);
    });
    card.querySelector('[data-field="title"]').addEventListener("input", (ev) => {
      step.title = ev.target.value;
      applyDetectedLang(step, langSelect);
      studioChanged(false);
    });
    card.querySelector('[data-field="caption"]').addEventListener("input", (ev) => {
      step.caption = ev.target.value.slice(0, 72);
      studioChanged(false);
    });
    const codeEl = card.querySelector('[data-field="code"]');
    codeEl.addEventListener("input", (ev) => {
      step.code = ev.target.value;
      step.langLocked = false;
      applyDetectedLang(step, langSelect);
      syncGutter(card, step);
      studioChanged(false);
    });
    codeEl.addEventListener("paste", (ev) => {
      const text = ev.clipboardData && ev.clipboardData.getData("text");
      if (text && looksLikeUnifiedDiff(text) && applyUnifiedDiff(text)) {
        ev.preventDefault();
        renderSteps();
        studioChanged(false);
        if (state.wasm) syncStudio();
        replayStudio();
        render();
        setStatus("Diff loaded. The preview animates from before to after.");
        return;
      }
      setTimeout(() => {
        step.code = codeEl.value;
        step.langLocked = false;
        applyDetectedLang(step, langSelect);
        clearStaleMarks(step);
        renderSteps();
        studioChanged(false);
        replayStudio();
      }, 0);
    });
    card.querySelector('[data-field="diff"]').addEventListener("change", (ev) => {
      step.diff = ev.target.checked;
      studioChanged(false);
    });
    card.querySelector('[data-field="call-token"]').addEventListener("input", (ev) => {
      step.callToken = ev.target.value;
      studioChanged(false);
    });
    card.querySelector('[data-field="call-text"]').addEventListener("input", (ev) => {
      step.callText = ev.target.value;
      studioChanged(false);
    });
    card.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      card.classList.add("drop");
    });
    card.addEventListener("dragleave", () => card.classList.remove("drop"));
    card.addEventListener("drop", async (ev) => {
      ev.preventDefault();
      card.classList.remove("drop");
      const file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (!file) return;
      step.title = file.name.slice(0, 64);
      step.code = (await file.text()).slice(0, 8000);
      step.langLocked = false;
      applyDetectedLang(step, langSelect);
      studioChanged(true);
    });
    card.querySelector('[data-act="up"]').addEventListener("click", () => moveStep(index, -1));
    card.querySelector('[data-act="down"]').addEventListener("click", () => moveStep(index, 1));
    card.querySelector('[data-act="remove"]').addEventListener("click", () => {
      state.studio.steps.splice(index, 1);
      studioChanged(true);
    });
    stepsEl.appendChild(card);
}

function moveStep(index, dir) {
  const next = index + dir;
  if (next < 0 || next >= state.studio.steps.length) return;
  const steps = state.studio.steps;
  const tmp = steps[index];
  steps[index] = steps[next];
  steps[next] = tmp;
  studioChanged(true);
}

let syncTimer = 0;
function studioChanged(rebuild) {
  if (rebuild) renderSteps();
  const empty = state.studio.steps.length === 1 && !String(state.studio.steps[0].code || "").trim();
  const hint = document.getElementById("empty-hint");
  if (hint) hint.hidden = !empty;
  persist();
  refreshEmbedPanel();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (state.mode !== "studio") return;
    const keep = state.timeMs;
    if (state.wasm) {
      syncStudio();
      state.timeMs = Math.min(keep, state.durationMs);
    }
    render();
  }, 80);
}

function setPressed(root, attr, value) {
  for (const btn of document.querySelectorAll(`${root} [${attr}]`)) {
    btn.setAttribute("aria-pressed", btn.getAttribute(attr) === String(value) ? "true" : "false");
  }
}

function appendThemeButton(root, theme) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "theme-thumb";
  btn.dataset.theme = theme.id;
  btn.setAttribute("role", "radio");
  btn.setAttribute("aria-checked", theme.id === state.studio.theme ? "true" : "false");
  btn.innerHTML = `<span class="thumb-stage" style="background:${theme.bg}"><span class="thumb-card" style="background:${theme.panel};color:${theme.ink}"><span style="color:${theme.kw}">fn</span> hi</span></span><span class="name">${theme.label}</span>`;
  btn.addEventListener("click", () => {
    state.studio.theme = theme.id;
    document.getElementById("theme").value = theme.id;
    renderThemePicker();
    studioChanged(false);
  });
  root.appendChild(btn);
}

function renderThemePicker() {
  const root = document.getElementById("theme-picker");
  if (!root) return;
  themeBuild += 1;
  root.innerHTML = "";
  for (const theme of THEMES) appendThemeButton(root, theme);
}

function syncAudioControls() {
  const keys = document.getElementById("key-sounds").checked;
  const music = document.getElementById("music").checked;
  document.getElementById("key-volume").disabled = !keys;
  document.getElementById("key-style-seg").querySelectorAll("button").forEach((btn) => { btn.disabled = !keys; });
  document.getElementById("music-volume").disabled = !music;
}

async function fillOptionsProgressive() {
  document.getElementById("theme").value = state.studio.theme;
  const root = document.getElementById("theme-picker");
  if (root) {
    const token = ++themeBuild;
    root.innerHTML = "";
    for (const theme of THEMES) {
      if (token !== themeBuild) break;
      appendThemeButton(root, theme);
      await yieldToMain();
    }
  }
  fillOptionFields();
}

function fillOptions() {
  document.getElementById("theme").value = state.studio.theme;
  renderThemePicker();
  fillOptionFields();
}

function fillOptionFields() {
  setPressed("#bg-seg", "data-bg", state.studio.bg);
  setPressed("#chrome-seg", "data-chrome", state.studio.chrome);
  setPressed("#aspect-seg", "data-aspect", state.studio.aspect);
  setPressed("#format-seg", "data-format", state.studio.format);
  setPressed("#res-seg", "data-res", state.studio.res);
  document.getElementById("aspect").value = state.studio.aspect;
  document.getElementById("step-sec").value = String(state.studio.stepSec);
  document.getElementById("type-first").checked = state.studio.typeFirst;
  document.getElementById("fx-glow").checked = state.studio.glow;
  document.getElementById("fx-drip").checked = state.studio.drip;
  document.getElementById("fx-embers").checked = state.studio.embers;
  document.getElementById("font-pct").value = String(state.studio.fontPct);
  document.getElementById("line-numbers").checked = state.studio.lineNumbers;
  document.getElementById("detect-lang").checked = state.studio.detectLang;
  document.getElementById("export-format").value = state.studio.format;
  document.getElementById("export-res").value = state.studio.res;
  document.getElementById("gif-fps").value = String(state.studio.gifFps);
  document.getElementById("gif-fps-field").hidden = state.studio.format !== "gif";
  document.getElementById("chrome").value = String(state.studio.chrome);
  document.getElementById("pad").value = String(state.studio.pad);
  document.getElementById("radius").value = String(state.studio.radius);
  document.getElementById("watermark").checked = state.studio.watermark;
  document.getElementById("key-sounds").checked = state.studio.keySounds;
  setPressed("#key-style-seg", "data-key-style", state.studio.keyStyle);
  document.getElementById("key-volume").value = String(state.studio.keyVolume);
  document.getElementById("music").checked = state.studio.music;
  document.getElementById("music-volume").value = String(state.studio.musicVolume);
  document.getElementById("speed").value = String(state.studio.speed);
  document.getElementById("speed-label").textContent = `${state.studio.speed}x`;
  document.getElementById("intro-on").checked = state.studio.intro;
  document.getElementById("outro-on").checked = state.studio.outro;
  document.getElementById("lower-on").checked = state.studio.lower;
  setPressed("#card-style-seg", "data-card-style", state.studio.cardStyle);
  document.getElementById("card-title").value = state.studio.cardTitle;
  document.getElementById("card-subtitle").value = state.studio.cardSubtitle;
  document.getElementById("card-handle").value = state.studio.handle;
  document.getElementById("card-repo").value = state.studio.repo;
  const total = document.getElementById("total-duration");
  if (total) total.textContent = formatTime(state.durationMs);
  const empty = state.studio.steps.length === 1 && !state.studio.steps[0].code.trim();
  document.getElementById("empty-hint").hidden = !empty;
  syncAudioControls();
}

const PRESETS = [
  {
    id: "paste",
    label: "Paste and type",
    studio: {
      theme: "vampire",
      aspect: "16:9",
      stepSec: 2.5,
      typeFirst: true,
      glow: true,
      drip: false,
      embers: false,
      keySounds: false,
      steps: [{ lang: "python", title: "hello.py", code: "print(\"hello\")\n" }],
    },
  },
  {
    id: "theme",
    label: "GitHub dark theme",
    studio: {
      theme: "github-dark",
      aspect: "16:9",
      stepSec: 2.5,
      typeFirst: true,
      glow: false,
      drip: false,
      embers: false,
      bg: "solid",
      keySounds: false,
      steps: [{ lang: "rust", title: "main.rs", code: "fn main() {\n    println!(\"hello\");\n}\n" }],
    },
  },
  {
    id: "diff",
    label: "Diff a bug fix",
    studio: {
      theme: "crypt",
      aspect: "16:9",
      stepSec: 2.5,
      typeFirst: false,
      glow: false,
      drip: true,
      embers: false,
      keySounds: false,
      steps: [
        { lang: "python", title: "last.py", code: "def last(items):\n    return items[len(items)]\n" },
        { lang: "python", title: "last.py", diff: true, code: "def last(items):\n    return items[len(items) - 1]\n" },
      ],
    },
  },
  {
    id: "callout",
    label: "Callout and caption",
    studio: {
      theme: "vampire",
      aspect: "16:9",
      stepSec: 3,
      typeFirst: false,
      glow: true,
      drip: false,
      embers: false,
      keySounds: false,
      steps: [{
        lang: "rust",
        title: "last.rs",
        caption: "The last index is length minus one",
        code: "fn last(items: &[i32]) -> i32 {\n    items[items.len() - 1]\n}\n",
        callLine: 2,
        callToken: "- 1",
        callText: "Last valid index",
      }],
    },
  },
  {
    id: "caption",
    label: "Tall caption",
    studio: {
      theme: "midnight",
      aspect: "9:16",
      stepSec: 2.5,
      typeFirst: true,
      glow: true,
      drip: false,
      embers: false,
      keySounds: false,
      steps: [{ lang: "javascript", title: "hello.js", caption: "Hello, in one line", code: "console.log(\"hello\")\n" }],
    },
  },
  {
    id: "audio",
    label: "Keystroke sounds",
    studio: {
      theme: "nosferatu",
      aspect: "16:9",
      stepSec: 2.5,
      typeFirst: true,
      glow: true,
      drip: false,
      embers: false,
      keySounds: true,
      keyStyle: "soft",
      keyVolume: 42,
      music: false,
      steps: [{ lang: "go", title: "hello.go", code: "func main() {\n    println(\"hello\")\n}\n" }],
    },
  },
  {
    id: "languages",
    label: "Four languages",
    studio: {
      theme: "parchment",
      aspect: "16:9",
      stepSec: 1.8,
      typeFirst: true,
      glow: false,
      drip: true,
      embers: false,
      keySounds: false,
      steps: [
        { lang: "blood", title: "hello.blood", code: "pub fn main() {\n    print(\"hello\")\n}\n" },
        { lang: "typescript", title: "hello.ts", code: "console.log(\"hello\")\n" },
        { lang: "kotlin", title: "hello.kt", code: "fun main() {\n    println(\"hello\")\n}\n" },
        { lang: "sql", title: "hello.sql", code: "SELECT 'hello';\n" },
      ],
    },
  },
  {
    id: "hello",
    label: "Blood to Python",
    studio: {
      theme: "nosferatu",
      aspect: "16:9",
      stepSec: 2.5,
      typeFirst: true,
      glow: true,
      drip: true,
      embers: false,
      keySounds: false,
      steps: [
        { lang: "blood", title: "hello.blood", code: "pub fn main() {\n    print(\"hello\")\n}\n" },
        { lang: "python", title: "hello.py", code: "print(\"hello\")\n" },
      ],
    },
  },
];

function renderPresets() {
  const root = document.getElementById("presets");
  root.innerHTML = "";
  for (const preset of PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = preset.label;
    btn.addEventListener("click", () => {
      const audio = {
        keySounds: state.studio.keySounds,
        keyStyle: state.studio.keyStyle,
        keyVolume: state.studio.keyVolume,
        music: state.studio.music,
        musicVolume: state.studio.musicVolume,
      };
      state.studio = cloneStudio(preset.studio);
      Object.assign(state.studio, audio);
      fillOptions();
      renderSteps();
      studioChanged(false);
      state.timeMs = 0;
      setStatus(`${preset.label} loaded.`);
    });
    root.appendChild(btn);
  }
}

async function showSource(scene) {
  const file = (SCENES[scene] && SCENES[scene].file) || "";
  sourceFile.textContent = file;
  try {
    const response = await fetch(file);
    if (!response.ok) throw new Error(`could not load ${file}`);
    sourceCode.textContent = await response.text();
  } catch (err) {
    sourceCode.textContent = `Could not load ${file}.`;
    console.error(err);
  }
}

function setScene(index) {
  state.scene = index;
  state.durationMs = (SCENES[index] && SCENES[index].duration) || 0;
  state.timeMs = 0;
  state.playing = !state.exporting && !prefersReducedMotion();
  state.lastTs = 0;
  playLabel();
  for (const btn of document.querySelectorAll(".scene-list button")) {
    btn.setAttribute("aria-pressed", btn.dataset.scene === String(index) ? "true" : "false");
  }
  showSource(index);
  render();
  if (state.playing && !previewActive()) requestAnimationFrame(tick);
}

let autoplayArmed = false;

function cancelAutoplay() {
  autoplayArmed = false;
}

function startPreviewPlayback() {
  if (state.exporting || state.playing || prefersReducedMotion()) return;
  state.playing = true;
  state.lastTs = 0;
  playLabel();
  if (!previewIsVisible()) return;
  startPreviewAudio();
  if (previewActive()) postPreview({ type: "play" });
  else requestAnimationFrame(tick);
}

function armAutoplay() {
  if (prefersReducedMotion() || autoplayArmed) return;
  autoplayArmed = true;
  const go = (ev) => {
    if (!autoplayArmed) return;
    const target = ev && ev.target;
    if (target && target.closest && target.closest("#play, #example-play")) return;
    autoplayArmed = false;
    window.removeEventListener("pointerdown", go);
    window.removeEventListener("keydown", go);
    startPreviewPlayback();
  };
  window.addEventListener("pointerdown", go, { once: true });
  window.addEventListener("keydown", go, { once: true });
}

function setMode(mode, options) {
  const autoplay = !options || options.autoplay !== false;
  state.mode = mode;
  state.playing = false;
  state.timeMs = 0;
  state.lastTs = 0;
  stopPreviewAudio();
  document.getElementById("studio-view").hidden = mode !== "studio";
  document.getElementById("examples-view").hidden = mode !== "examples";
  document.querySelector(".hero").hidden = mode !== "studio";
  document.getElementById("presets").hidden = mode !== "studio";
  const presetLabel = document.getElementById("preset-label");
  if (presetLabel) presetLabel.hidden = mode !== "studio";
  document.getElementById("tab-studio").setAttribute("aria-selected", mode === "studio" ? "true" : "false");
  document.getElementById("tab-examples").setAttribute("aria-selected", mode === "examples" ? "true" : "false");
  if (mode === "studio") {
    if (state.wasm) syncStudio();
    state.playing = autoplay && !prefersReducedMotion();
    playLabel();
    render();
    if (state.playing) {
      startPreviewAudio();
      if (!previewActive()) requestAnimationFrame(tick);
    }
    setStatus("Ready. Press Play to watch the preview. ? lists shortcuts.");
  } else {
    setScene(state.scene);
    renderTemplates();
    renderProjects();
    exampleStatus.textContent = "Pick a template or a project to open it in Studio, or pick a scene. View source shows the Blood that paints a scene.";
  }
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function encodeVint(value) {
  if (value < 0x7f) return Uint8Array.of(0x80 | value);
  if (value < 0x3fff) return Uint8Array.of(0x40 | (value >> 8), value & 0xff);
  if (value < 0x1fffff) return Uint8Array.of(0x20 | (value >> 16), (value >> 8) & 0xff, value & 0xff);
  return Uint8Array.of(0x10 | (value >> 24), (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff);
}

function concatBytes(parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function ebmlId(id) {
  const bytes = [];
  let v = id;
  while (v > 0) {
    bytes.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return Uint8Array.from(bytes);
}

function ebmlElem(id, payload) {
  return concatBytes([ebmlId(id), encodeVint(payload.length), payload]);
}

function u8(n) { return Uint8Array.of(n & 0xff); }
function u16(n) { return Uint8Array.of((n >> 8) & 0xff, n & 0xff); }
function float64(n) {
  const buf = new ArrayBuffer(8);
  new DataView(buf).setFloat64(0, n, false);
  return new Uint8Array(buf);
}
function ascii(s) { return new TextEncoder().encode(s); }

function muxWebm(chunks, width, height, durationMs) {
  const ebml = ebmlElem(0x1a45dfa3, concatBytes([
    ebmlElem(0x4286, u8(1)),
    ebmlElem(0x42f7, u8(1)),
    ebmlElem(0x42f2, u8(4)),
    ebmlElem(0x42f3, u8(8)),
    ebmlElem(0x4282, ascii("webm")),
    ebmlElem(0x4287, u8(2)),
    ebmlElem(0x4285, u8(2)),
  ]));
  const info = ebmlElem(0x1549a966, concatBytes([
    ebmlElem(0x2ad7b1, Uint8Array.of(0x0f, 0x42, 0x40)),
    ebmlElem(0x4489, float64(durationMs)),
    ebmlElem(0x4d80, ascii("Drawcula")),
    ebmlElem(0x5741, ascii("Drawcula")),
  ]));
  const video = ebmlElem(0xe0, concatBytes([
    ebmlElem(0xb0, u16(width)),
    ebmlElem(0xba, u16(height)),
  ]));
  const track = ebmlElem(0xae, concatBytes([
    ebmlElem(0xd7, u8(1)),
    ebmlElem(0x73c5, u8(1)),
    ebmlElem(0x83, u8(1)),
    ebmlElem(0x86, ascii("V_VP8")),
    video,
  ]));
  const tracks = ebmlElem(0x1654ae6b, track);
  const clusterParts = [ebmlElem(0xe7, u8(0))];
  for (const chunk of chunks) {
    const ts = Math.round(chunk.timestamp / 1000);
    const header = new Uint8Array(4);
    header[0] = 0x81;
    header[1] = (ts >> 8) & 0xff;
    header[2] = ts & 0xff;
    header[3] = chunk.type === "key" ? 0x80 : 0x00;
    clusterParts.push(ebmlElem(0xa3, concatBytes([header, chunk.data])));
  }
  const cluster = ebmlElem(0x1f43b675, concatBytes(clusterParts));
  const segment = ebmlElem(0x18538067, concatBytes([info, tracks, cluster]));
  return new Blob([ebml, segment], { type: "video/webm" });
}

function exportChoice() {
  if (state.mode === "studio") {
    return { format: state.studio.format, res: state.studio.res, gifFps: state.studio.gifFps };
  }
  return {
    format: document.getElementById("example-format").value,
    res: document.getElementById("example-res").value === "1080" ? "1080" : "720",
    gifFps: 12,
  };
}

function progressEl() {
  return document.getElementById(state.mode === "studio" ? "export-progress" : "example-progress");
}

function setProgress(done, total) {
  const bar = progressEl();
  bar.hidden = false;
  bar.max = total;
  bar.value = done;
  setStatus(`Exporting frame ${done} / ${total}`);
}

function exportCanvas() {
  const src = activeCanvas();
  const choice = exportChoice();
  if (state.mode === "examples" && choice.res === "1080") {
    const out = document.createElement("canvas");
    out.width = 1920;
    out.height = 1080;
    const ctx = out.getContext("2d", { alpha: false });
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(src, 0, 0, 1920, 1080);
    return out;
  }
  return src;
}

async function pickAvc() {
  const codecs = ["avc1.42001f", "avc1.4d001f", "avc1.640028", "avc1.4d0028"];
  const canvas = exportCanvas();
  for (const codec of codecs) {
    const config = {
      codec,
      width: canvas.width,
      height: canvas.height,
      bitrate: canvas.width >= 1920 || canvas.height >= 1920 ? 8_000_000 : 4_000_000,
      framerate: 30,
      avc: { format: "avc" },
    };
    if (typeof VideoEncoder === "undefined") break;
    const support = await VideoEncoder.isConfigSupported(config);
    if (support.supported) return support.config || config;
  }
  throw new Error("H.264 encoding is not supported");
}

async function encodeFrames(config, fps, onFrame) {
  const frames = Math.max(1, Math.round((state.durationMs / 1000) * fps));
  state.playing = false;
  playLabel();
  const chunks = [];
  let description = null;
  let encoder = null;
  let encoderError = null;
  if (!onFrame) {
    if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
      throw new Error("WebCodecs is not available");
    }
    encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        chunks.push({ data, timestamp: chunk.timestamp, type: chunk.type });
        const desc = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (desc && !description) description = desc instanceof Uint8Array ? desc : new Uint8Array(desc);
      },
      error: (err) => { encoderError = err; },
    });
    encoder.configure(config);
  }
  for (let i = 0; i < frames; i++) {
    if (encoderError) throw encoderError;
    state.timeMs = Math.min(state.durationMs, Math.round((i / fps) * 1000));
    render();
    const frameCanvas = exportCanvas();
    if (onFrame) onFrame(frameCanvas);
    else {
      const frame = new VideoFrame(frameCanvas, { timestamp: Math.round((i * 1_000_000) / fps) });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
    }
    if (i % 4 === 0 || i + 1 === frames) {
      setProgress(i + 1, frames);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  if (encoder) {
    await encoder.flush();
    encoder.close();
    if (encoderError) throw encoderError;
    if (chunks.length === 0) throw new Error("encoder produced no frames");
  }
  const canvas = exportCanvas();
  return { chunks, description, width: canvas.width, height: canvas.height };
}

const scriptLoads = new Map();

function loadScript(src) {
  if (scriptLoads.has(src)) return scriptLoads.get(src);
  const pending = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load " + src));
    document.head.appendChild(script);
  });
  scriptLoads.set(src, pending);
  return pending;
}

async function ensureAudio() {
  if (!window.DrawculaAudio) await loadScript("audio.js");
  if (!window.DrawculaAudio) throw new Error("Audio tools did not load");
  return window.DrawculaAudio;
}

async function ensureMp4() {
  if (typeof muxMp4 !== "function") await loadScript("mp4.js");
  if (typeof muxMp4 !== "function") throw new Error("MP4 tools did not load");
}

async function ensureGif() {
  if (typeof encodeGif !== "function") await loadScript("gif.js");
  if (typeof encodeGif !== "function") throw new Error("GIF tools did not load");
}

async function exportMp4() {
  await ensureMp4();
  const config = await pickAvc();
  const encoded = await encodeFrames(config, 30);
  let audio = null;
  if (state.mode === "studio") {
    const audioApi = await ensureAudio();
    if (audioApi.wantsAudio(state.studio)) {
      setStatus("Mixing audio…");
      audio = await audioApi.soundtrackForExport(state.studio, state.durationMs);
      window.__drawculaAudioExport = audio ? {
        frames: audio.frameCount,
        priming: audio.priming,
        sampleRate: audio.sampleRate,
        keyTimes: audioApi.keyTimes(state.studio),
      } : null;
    } else {
      window.__drawculaAudioExport = null;
    }
  }
  return muxMp4(encoded.chunks, encoded.width, encoded.height, 30, encoded.description, audio);
}

async function exportWebCodecs() {
  const canvas = exportCanvas();
  const config = {
    codec: "vp8",
    width: canvas.width,
    height: canvas.height,
    bitrate: canvas.width >= 1920 ? 8_000_000 : 4_000_000,
    framerate: 30,
  };
  const support = await VideoEncoder.isConfigSupported(config);
  if (!support.supported) throw new Error("VP8 encoding is not supported");
  const encoded = await encodeFrames(support.config || config, 30);
  return muxWebm(encoded.chunks, encoded.width, encoded.height, state.durationMs);
}

async function exportGif() {
  await ensureGif();
  const fps = exportChoice().gifFps || 12;
  const frames = [];
  let width = 0;
  let height = 0;
  await encodeFrames(null, fps, (canvas) => {
    const scale = Math.min(1, 640 / Math.max(canvas.width, canvas.height));
    width = Math.max(2, Math.round(canvas.width * scale));
    height = Math.max(2, Math.round(canvas.height * scale));
    const small = document.createElement("canvas");
    small.width = width;
    small.height = height;
    const ctx = small.getContext("2d", { alpha: false });
    ctx.drawImage(canvas, 0, 0, width, height);
    frames.push(ctx.getImageData(0, 0, width, height).data);
  });
  setStatus("Quantizing GIF…");
  return encodeGif(frames, width, height, fps);
}

function recorderMime(preferMp4) {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  const types = preferMp4
    ? ["video/mp4", "video/webm;codecs=vp8", "video/webm"]
    : ["video/webm;codecs=vp8", "video/webm", "video/mp4"];
  for (const type of types) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch (err) { /* some browsers throw on unknown types */ }
  }
  return "";
}

function canRecordVideo(preferMp4) {
  const canvas = activeCanvas();
  return !!(canvas && typeof canvas.captureStream === "function" && recorderMime(preferMp4));
}

function unsupportedExportMessage(format) {
  const label = format === "webm" ? "WebM" : "MP4";
  return `This browser cannot export ${label}. GIF export and PNG snapshot still work here. Chrome and Firefox can export ${label}.`;
}

async function canEncodeAvc() {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return false;
  try {
    await pickAvc();
    return true;
  } catch (err) {
    return false;
  }
}

async function canEncodeVp8() {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return false;
  try {
    const canvas = exportCanvas();
    const support = await VideoEncoder.isConfigSupported({
      codec: "vp8",
      width: canvas.width,
      height: canvas.height,
      bitrate: 4_000_000,
      framerate: 30,
    });
    return !!support.supported;
  } catch (err) {
    return false;
  }
}

async function videoFormatReady(format) {
  if (format === "gif") return true;
  if (format === "mp4") return (await canEncodeAvc()) || canRecordVideo(true);
  if (format === "webm") return (await canEncodeVp8()) || canRecordVideo(false);
  return false;
}

async function exportMediaRecorder(preferMp4) {
  const canvas = activeCanvas();
  const mime = recorderMime(!!preferMp4);
  if (!mime || !canvas.captureStream) {
    throw new Error(unsupportedExportMessage(preferMp4 ? "mp4" : "webm"));
  }
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const parts = [];
  recorder.ondataavailable = (ev) => { if (ev.data.size) parts.push(ev.data); };
  const done = new Promise((resolve) => { recorder.onstop = resolve; });
  state.timeMs = 0;
  state.playing = true;
  state.lastTs = 0;
  playLabel();
  recorder.start();
  requestAnimationFrame(tick);
  await new Promise((r) => setTimeout(r, state.durationMs + 250));
  state.playing = false;
  playLabel();
  recorder.stop();
  await done;
  return new Blob(parts, { type: mime });
}

async function ensureMainWasm() {
  if (state.wasm) return;
  const { instance } = await loadWasm();
  const e = instance.exports;
  if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  state.wasm = e;
  state.handle = e.drawcula_init();
  state.ptrName = e.blood_alloc(96, 16) >>> 0;
  if (!state.ptrName) throw new Error("could not allocate name memory");
}

async function exportVideo(button) {
  if (state.exporting) return;
  state.exporting = true;
  button.disabled = true;
  stopPreviewAudio();
  postPreview({ type: "halt" });
  setStatus("Exporting…");
  try {
    const choice = exportChoice();
    if (choice.format !== "gif" && !(await videoFormatReady(choice.format))) {
      const message = unsupportedExportMessage(choice.format);
      setStatus(message, true);
      window.__drawculaExport = { ok: false, error: message, unsupported: true };
      progressEl().hidden = true;
      return;
    }
    await ensureMainWasm();
    if (state.mode === "studio") syncStudio();
    let blob;
    let how = choice.format;
    let ext = choice.format;
    setStatus(choice.format === "gif" ? "Loading the GIF encoder…" : "Loading the video encoder…");
    try {
      if (choice.format === "gif") blob = await exportGif();
      else if (choice.format === "webm") blob = await exportWebCodecs();
      else blob = await exportMp4();
    } catch (err) {
      if (choice.format === "gif") throw err;
      if (!canRecordVideo(choice.format === "mp4")) {
        throw new Error(unsupportedExportMessage(choice.format));
      }
      how = "MediaRecorder";
      setStatus(`WebCodecs unavailable (${err.message}). Falling back to the browser recorder…`);
      blob = await exportMediaRecorder(choice.format === "mp4");
      ext = blob.type.includes("mp4") ? "mp4" : "webm";
    }
    const base = state.mode === "studio" ? "drawcula-studio" : `drawcula-${(SCENES[state.scene] && SCENES[state.scene].name) || "scene"}`;
    const name = `${base}.${ext}`;
    downloadBlob(blob, name);
    progressEl().hidden = true;
    setStatus(`Exported ${name} with ${how} (${Math.round(blob.size / 1024)} KB)`);
    window.__drawculaExport = { ok: true, how, size: blob.size, name, width: state.width, height: state.height, blob };
    showSharePanel(window.__drawculaExport);
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    const friendly = /cannot export|still work here/i.test(message);
    if (!friendly) console.error(err);
    setStatus(friendly ? message : `Export failed: ${message}`, true);
    window.__drawculaExport = { ok: false, error: friendly ? message : String(err), unsupported: friendly };
    progressEl().hidden = true;
  } finally {
    state.exporting = false;
    button.disabled = false;
    render();
  }
}

playBtn.addEventListener("click", playPause);
document.getElementById("sound").addEventListener("click", async () => {
  try {
    const audioApi = await ensureAudio();
    const nextMuted = !audioApi.isMuted();
    audioApi.setMuted(nextMuted);
    soundLabel();
    if (!nextMuted && state.playing && state.mode === "studio") startPreviewAudio();
    setStatus(nextMuted ? "Preview muted." : "Preview sound on.");
  } catch (err) {
    setStatus(`Could not turn sound on: ${err.message}`, true);
  }
});
soundLabel();
examplePlay.addEventListener("click", playPause);
scrub.addEventListener("input", () => {
  state.playing = false;
  playLabel();
  stopPreviewAudio();
  state.timeMs = (Number(scrub.value) / 1000) * state.durationMs;
  if (previewActive()) postPreview({ type: "seek", timeMs: state.timeMs });
  else render();
});
exampleScrub.addEventListener("input", () => {
  state.playing = false;
  playLabel();
  state.timeMs = (Number(exampleScrub.value) / 1000) * state.durationMs;
  if (previewActive()) postPreview({ type: "seek", timeMs: state.timeMs });
  else render();
});
exportBtn.addEventListener("click", () => exportVideo(exportBtn));
exampleExport.addEventListener("click", () => exportVideo(exampleExport));

document.getElementById("tab-studio").addEventListener("click", () => setMode("studio"));
document.getElementById("tab-examples").addEventListener("click", () => setMode("examples"));
document.getElementById("add-step").addEventListener("click", () => {
  if (state.studio.steps.length >= 12) return;
  state.studio.steps.push({ lang: "blood", title: "snippet.blood", code: "", diff: false, callLine: 0, callToken: "", callText: "", caption: "", langLocked: false });
  studioChanged(true);
});
document.getElementById("aspect").addEventListener("change", (ev) => {
  state.studio.aspect = ev.target.value;
  studioChanged(false);
});
for (const btn of document.querySelectorAll("#bg-seg [data-bg]")) {
  btn.addEventListener("click", () => {
    state.studio.bg = btn.dataset.bg;
    fillOptions();
    studioChanged(false);
  });
}
for (const btn of document.querySelectorAll("#chrome-seg [data-chrome]")) {
  btn.addEventListener("click", () => {
    state.studio.chrome = Number(btn.dataset.chrome) || 0;
    document.getElementById("chrome").value = String(state.studio.chrome);
    fillOptions();
    studioChanged(false);
  });
}
for (const btn of document.querySelectorAll("#aspect-seg [data-aspect]")) {
  btn.addEventListener("click", () => {
    state.studio.aspect = btn.dataset.aspect;
    document.getElementById("aspect").value = state.studio.aspect;
    fillOptions();
    studioChanged(false);
  });
}
for (const btn of document.querySelectorAll("#format-seg [data-format]")) {
  btn.addEventListener("click", () => {
    state.studio.format = btn.dataset.format;
    document.getElementById("export-format").value = state.studio.format;
    fillOptions();
    persist();
  });
}
for (const btn of document.querySelectorAll("#res-seg [data-res]")) {
  btn.addEventListener("click", () => {
    state.studio.res = btn.dataset.res === "1080" ? "1080" : "720";
    document.getElementById("export-res").value = state.studio.res;
    fillOptions();
    studioChanged(false);
  });
}
document.getElementById("step-sec").addEventListener("change", (ev) => {
  state.studio.stepSec = Math.min(12, Math.max(1.5, Number(ev.target.value) || 4.5));
  ev.target.value = String(state.studio.stepSec);
  studioChanged(false);
});
document.getElementById("speed").addEventListener("input", (ev) => {
  state.studio.speed = clampSpeed(ev.target.value);
  document.getElementById("speed-label").textContent = `${state.studio.speed}x`;
  studioChanged(false);
});
for (const btn of document.querySelectorAll("#fit-seg [data-fit]")) {
  btn.addEventListener("click", () => fitDuration(Number(btn.dataset.fit)));
}
document.getElementById("intro-on").addEventListener("change", (ev) => {
  state.studio.intro = ev.target.checked;
  studioChanged(false);
});
document.getElementById("outro-on").addEventListener("change", (ev) => {
  state.studio.outro = ev.target.checked;
  studioChanged(false);
});
document.getElementById("lower-on").addEventListener("change", (ev) => {
  state.studio.lower = ev.target.checked;
  studioChanged(false);
});
for (const btn of document.querySelectorAll("#card-style-seg [data-card-style]")) {
  btn.addEventListener("click", () => {
    state.studio.cardStyle = Number(btn.dataset.cardStyle) || 0;
    fillOptions();
    studioChanged(false);
  });
}
for (const id of ["card-title", "card-subtitle", "card-handle", "card-repo"]) {
  document.getElementById(id).addEventListener("input", (ev) => {
    const key = { "card-title": "cardTitle", "card-subtitle": "cardSubtitle", "card-handle": "handle", "card-repo": "repo" }[id];
    const max = { cardTitle: 64, cardSubtitle: 80, handle: 32, repo: 80 }[key];
    state.studio[key] = String(ev.target.value || "").slice(0, max);
    studioChanged(false);
  });
}
document.getElementById("type-first").addEventListener("change", (ev) => {
  state.studio.typeFirst = ev.target.checked;
  studioChanged(false);
});
document.getElementById("fx-glow").addEventListener("change", (ev) => {
  state.studio.glow = ev.target.checked;
  studioChanged(false);
});
document.getElementById("fx-drip").addEventListener("change", (ev) => {
  state.studio.drip = ev.target.checked;
  studioChanged(false);
});
document.getElementById("fx-embers").addEventListener("change", (ev) => {
  state.studio.embers = ev.target.checked;
  studioChanged(false);
});
document.getElementById("font-pct").addEventListener("input", (ev) => {
  state.studio.fontPct = Math.min(160, Math.max(70, Number(ev.target.value) || 100));
  studioChanged(false);
});
document.getElementById("line-numbers").addEventListener("change", (ev) => {
  state.studio.lineNumbers = ev.target.checked;
  studioChanged(false);
});
document.getElementById("detect-lang").addEventListener("change", (ev) => {
  state.studio.detectLang = ev.target.checked;
  studioChanged(false);
});
document.getElementById("export-format").addEventListener("change", (ev) => {
  state.studio.format = ev.target.value;
  persist();
});
document.getElementById("export-res").addEventListener("change", (ev) => {
  state.studio.res = ev.target.value === "1080" ? "1080" : "720";
  studioChanged(false);
});
document.getElementById("gif-fps").addEventListener("change", (ev) => {
  state.studio.gifFps = Number(ev.target.value) || 12;
  persist();
});
document.getElementById("radius").addEventListener("input", (ev) => {
  state.studio.radius = Math.min(28, Math.max(0, Number(ev.target.value) || 0));
  studioChanged(false);
});
document.getElementById("pad").addEventListener("input", (ev) => {
  state.studio.pad = Math.min(40, Math.max(0, Number(ev.target.value) || 0));
  studioChanged(false);
});
document.getElementById("watermark").addEventListener("change", (ev) => {
  state.studio.watermark = ev.target.checked;
  studioChanged(false);
});
document.getElementById("key-sounds").addEventListener("change", (ev) => {
  state.studio.keySounds = ev.target.checked;
  syncAudioControls();
  studioChanged(false);
  if (state.playing) startPreviewAudio();
});
document.getElementById("key-style-seg").addEventListener("click", (ev) => {
  const btn = ev.target.closest("[data-key-style]");
  if (!btn) return;
  state.studio.keyStyle = btn.getAttribute("data-key-style") === "typewriter" ? "typewriter" : "soft";
  setPressed("#key-style-seg", "data-key-style", state.studio.keyStyle);
  studioChanged(false);
  if (state.playing) startPreviewAudio();
});
document.getElementById("key-volume").addEventListener("input", (ev) => {
  state.studio.keyVolume = Math.min(100, Math.max(0, Number(ev.target.value) || 0));
  studioChanged(false);
  if (state.playing) startPreviewAudio();
});
document.getElementById("music").addEventListener("change", (ev) => {
  state.studio.music = ev.target.checked;
  syncAudioControls();
  studioChanged(false);
  if (state.playing) startPreviewAudio();
});
document.getElementById("music-volume").addEventListener("input", (ev) => {
  state.studio.musicVolume = Math.min(100, Math.max(0, Number(ev.target.value) || 0));
  studioChanged(false);
  if (state.playing) startPreviewAudio();
});
document.getElementById("copy-link").addEventListener("click", async () => {
  persist();
  try {
    await navigator.clipboard.writeText(location.href);
    setStatus("Share link copied. It reopens this animation.");
  } catch (err) {
    setStatus("Clipboard is blocked. Copy the address bar to share this animation.", true);
  }
});

document.getElementById("share-caption").addEventListener("input", refreshShareIntents);
document.getElementById("share-tag").addEventListener("change", () => {
  document.getElementById("share-caption").value = generatedCaption();
  refreshShareIntents();
});
document.getElementById("copy-caption").addEventListener("click", async () => {
  refreshShareIntents();
  const text = `${currentCaption()}\n${sharePageUrl()}`;
  try {
    await navigator.clipboard.writeText(text);
    setStatus("Caption copied. Paste it with the share link.");
  } catch (err) {
    setStatus("Clipboard is blocked. Copy the caption from the box.", true);
  }
});
document.getElementById("native-share").addEventListener("click", async () => {
  refreshShareIntents();
  const caption = currentCaption();
  const url = sharePageUrl();
  const exported = state.lastExport;
  try {
    if (exported && exported.blob && navigator.canShare) {
      const file = new File([exported.blob], exported.name || "drawcula-studio.mp4", {
        type: exported.blob.type || "video/mp4",
      });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Drawcula", text: caption });
        setStatus("Share sheet opened with the exported file.");
        return;
      }
    }
    if (navigator.share) {
      await navigator.share({ title: "Drawcula", text: caption, url });
      setStatus("Share sheet opened.");
      return;
    }
    setStatus("This browser has no share sheet. Copy the caption or use a compose button.");
  } catch (err) {
    if (err && err.name === "AbortError") return;
    setStatus("Could not open the share sheet.", true);
  }
});
for (const id of ["share-x", "share-linkedin", "share-bluesky", "share-reddit"]) {
  document.getElementById(id).addEventListener("click", refreshShareIntents);
}

function siteRoot() {
  return new URL(".", location.href).href;
}

function embedSnippets() {
  persist();
  const root = siteRoot();
  const share = location.href;
  const hash = location.hash.startsWith("#s=") ? location.hash : "";
  return {
    script: `<script type="module" src="${root}embed.js"><\/script>\n<drawcula-player src="${share}"><\/drawcula-player>`,
    iframe: `<iframe src="${root}embed.html${hash}" title="Drawcula animation" loading="lazy" style="width:100%;aspect-ratio:16/9;border:0"><\/iframe>`,
  };
}

document.getElementById("embed").addEventListener("click", () => {
  const panel = document.getElementById("embed-panel");
  const snippets = embedSnippets();
  document.getElementById("embed-script").value = snippets.script;
  document.getElementById("embed-iframe").value = snippets.iframe;
  panel.hidden = !panel.hidden;
  setStatus(panel.hidden ? "Embed snippets hidden." : "Embed snippets ready. Copy one into a blog or docs page.");
});

async function copyField(id, ok) {
  try {
    await navigator.clipboard.writeText(document.getElementById(id).value);
    setStatus(ok);
  } catch (err) {
    setStatus("Clipboard is blocked. Copy the snippet from the box.", true);
  }
}

function refreshEmbedPanel() {
  const panel = document.getElementById("embed-panel");
  if (!panel || panel.hidden) return;
  const snippets = embedSnippets();
  document.getElementById("embed-script").value = snippets.script;
  document.getElementById("embed-iframe").value = snippets.iframe;
}

document.getElementById("copy-embed-script").addEventListener("click", () => {
  refreshEmbedPanel();
  copyField("embed-script", "Web component snippet copied.");
});
document.getElementById("copy-embed-iframe").addEventListener("click", () => {
  refreshEmbedPanel();
  copyField("embed-iframe", "Iframe snippet copied.");
});

document.getElementById("download-json").addEventListener("click", () => {
  persist();
  const blob = new Blob([JSON.stringify(state.studio, null, 2)], { type: "application/json" });
  downloadBlob(blob, "drawcula-project.json");
  setStatus("Saved drawcula-project.json");
});

document.getElementById("import-json").addEventListener("click", () => {
  document.getElementById("import-file").click();
});

document.getElementById("import-file").addEventListener("change", async (ev) => {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = "";
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!raw || !Array.isArray(raw.steps) || raw.steps.length === 0) {
      throw new Error("JSON needs a steps array.");
    }
    state.studio = normalizeStudio(raw);
    fillOptions();
    renderSteps();
    studioChanged(false);
    if (state.wasm) syncStudio();
    state.timeMs = 0;
    render();
    refreshEmbedPanel();
    setStatus("Project JSON imported.");
  } catch (err) {
    setStatus(`Could not import JSON: ${err.message}`, true);
  }
});

function snapshotBlob() {
  return new Promise((resolve, reject) => {
    const canvas = activeCanvas();
    if (state.mode === "studio" && state.studio.bg === "transparent" && state.wasm) {
      const pixels = new Uint8ClampedArray(state.wasm.memory.buffer, state.ptr, state.width * state.height * 4);
      const out = document.createElement("canvas");
      out.width = state.width;
      out.height = state.height;
      const ctx = out.getContext("2d");
      ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), state.width, state.height), 0, 0);
      out.toBlob((blob) => blob ? resolve(blob) : reject(new Error("could not make a PNG")), "image/png");
      return;
    }
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("could not make a PNG")), "image/png");
  });
}

document.getElementById("png").addEventListener("click", async () => {
  try {
    if (state.mode === "studio" && state.studio.bg === "transparent") {
      const clickTime = state.timeMs;
      state.playing = false;
      playLabel();
      if (previewActive()) postPreview({ type: "pause" });
      await ensureMainWasm();
      state.timeMs = clickTime;
      syncStudio();
      renderMain();
    } else {
      render();
      await waitPreviewFrame();
    }
    downloadBlob(await snapshotBlob(), "drawcula-frame.png");
    setStatus("Saved drawcula-frame.png");
  } catch (err) {
    setStatus(`PNG failed: ${err.message}`, true);
  }
});
document.getElementById("copy-image").addEventListener("click", async () => {
  try {
    if (state.mode === "studio" && state.studio.bg === "transparent") {
      const clickTime = state.timeMs;
      state.playing = false;
      playLabel();
      if (previewActive()) postPreview({ type: "pause" });
      await ensureMainWasm();
      state.timeMs = clickTime;
      syncStudio();
      renderMain();
    } else {
      render();
      await waitPreviewFrame();
    }
    const blob = await snapshotBlob();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    setStatus("Frame copied.");
  } catch (err) {
    setStatus("Could not copy the image. Use PNG snapshot instead.", true);
  }
});

for (const btn of document.querySelectorAll("[data-social]")) {
  btn.addEventListener("click", () => {
    const kind = btn.dataset.social;
    state.studio.aspect = kind === "tall" ? "9:16" : kind === "square" ? "1:1" : "16:9";
    state.studio.res = "1080";
    state.studio.format = "mp4";
    fillOptions();
    persist();
    if (state.wasm) syncStudio();
    render();
    exportVideo(exportBtn);
  });
}

window.addEventListener("paste", (ev) => {
  const tag = ev.target && ev.target.tagName;
  if (tag === "TEXTAREA" || tag === "INPUT") return;
  const text = ev.clipboardData && ev.clipboardData.getData("text");
  if (!text || !text.trim() || state.mode !== "studio") return;
  ev.preventDefault();
  if (looksLikeUnifiedDiff(text) && applyUnifiedDiff(text)) {
    renderSteps();
    studioChanged(false);
    if (state.wasm) syncStudio();
    replayStudio();
    render();
    setStatus("Diff loaded. The preview animates from before to after.");
    return;
  }
  const pasted = snippetFromPaste(text);
  if (isStarterStudio()) {
    state.studio.steps = [pasted];
  } else {
    const empty = state.studio.steps.find((item) => !String(item.code || "").trim());
    if (empty) Object.assign(empty, pasted);
    else if (state.studio.steps.length < 12) state.studio.steps.push(pasted);
    else {
      setStatus("Studio holds 12 steps. Remove one before pasting another.", true);
      return;
    }
  }
  renderSteps();
  studioChanged(false);
  if (state.wasm) syncStudio();
  replayStudio();
  render();
  setStatus("Pasted. The preview is playing.");
});

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function typingTarget(target) {
  const tag = target && target.tagName;
  return tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" || (target && target.isContentEditable);
}

function shortcutsOpen() {
  const sheet = document.getElementById("shortcuts");
  return sheet && sheet.open;
}

function openShortcuts() {
  const sheet = document.getElementById("shortcuts");
  if (sheet && !sheet.open) sheet.showModal();
}

function closeShortcuts() {
  const sheet = document.getElementById("shortcuts");
  if (sheet && sheet.open) sheet.close();
}

window.addEventListener("keydown", (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
    ev.preventDefault();
    const button = state.mode === "studio" ? exportBtn : exampleExport;
    if (!button.disabled) exportVideo(button);
    return;
  }
  if (ev.key === "?" || (ev.key === "/" && ev.shiftKey)) {
    if (typingTarget(ev.target) || shortcutsOpen()) return;
    ev.preventDefault();
    openShortcuts();
    return;
  }
  if (shortcutsOpen()) return;
  if (typingTarget(ev.target)) return;
  if (ev.code === "Space") {
    const tag = ev.target && ev.target.tagName;
    if (tag === "SUMMARY" || tag === "BUTTON" || tag === "A") return;
    ev.preventDefault();
    playPause();
  } else if (ev.code === "ArrowRight" || ev.code === "ArrowLeft") {
    ev.preventDefault();
    const dir = ev.code === "ArrowRight" ? 1 : -1;
    if (ev.shiftKey) stepBy(dir);
    else scrubBy(dir);
  }
});

function scrubBy(dir) {
  if (state.exporting || !state.durationMs) return;
  state.playing = false;
  playLabel();
  stopPreviewAudio();
  const delta = Math.max(120, Math.round(state.durationMs / 40));
  state.timeMs = Math.min(state.durationMs, Math.max(0, state.timeMs + dir * delta));
  if (previewActive()) postPreview({ type: "seek", timeMs: state.timeMs });
  else render();
}

function fitDuration(targetSec) {
  const target = targetSec === 30 || targetSec === 60 ? targetSec : 15;
  const cards = (state.studio.intro ? 2.5 : 0) + (state.studio.outro ? 2.5 : 0);
  const steps = Math.max(1, state.studio.steps.length);
  let speed = clampSpeed(state.studio.speed);
  let step = (target * speed - cards) / steps;
  if (step > 12) {
    speed = clampSpeed((cards + steps * 12) / target);
    step = (target * speed - cards) / steps;
  } else if (step < 1.5) {
    speed = clampSpeed((cards + steps * 1.5) / target);
    step = (target * speed - cards) / steps;
  }
  state.studio.stepSec = Math.min(12, Math.max(1.5, Math.round(step * 10) / 10));
  state.studio.speed = speed;
  fillOptions();
  studioChanged(false);
}

function stepBy(dir) {
  if (state.exporting || !state.durationMs) return;
  state.playing = false;
  playLabel();
  if (state.mode === "studio") {
    const speed = clampSpeed(state.studio.speed);
    const introMs = state.studio.intro ? 2500 / speed : 0;
    const stepMs = Math.max(1, Math.round(Number(state.studio.stepSec) * 1000) / speed);
    const codeMs = Math.max(0, state.timeMs - introMs);
    const index = Math.min(state.studio.steps.length - 1, Math.floor(codeMs / stepMs));
    const next = Math.min(state.studio.steps.length - 1, Math.max(0, index + dir));
    state.timeMs = introMs + next * stepMs;
  } else {
    state.timeMs = dir > 0 ? state.durationMs : 0;
  }
  if (previewActive()) postPreview({ type: "seek", timeMs: state.timeMs });
  else render();
}

function setReadyControls(ready) {
  for (const id of ["play", "sound", "scrub", "export", "example-play", "example-export", "png", "copy-image", "copy-link", "embed"]) {
    const el = document.getElementById(id);
    if (el) el.disabled = !ready;
  }
  const stage = document.getElementById("stage-status");
  const exampleStage = document.getElementById("example-stage-status");
  if (stage) stage.hidden = ready;
  if (exampleStage) exampleStage.hidden = ready;
}

async function loadWasm() {
  const response = await fetch("drawcula.wasm");
  if (!response.ok) throw new Error(`could not load drawcula.wasm (${response.status})`);
  const type = response.headers.get("content-type") || "";
  if (type.includes("wasm") && WebAssembly.instantiateStreaming) {
    try {
      return await WebAssembly.instantiateStreaming(response.clone(), {});
    } catch (err) {
      // Some local servers send the wrong type. Fall back to the bytes.
    }
  }
  const bytes = await response.arrayBuffer();
  return WebAssembly.instantiate(bytes, {});
}

const TEMPLATES = [
  { id: "before-after", file: "examples/before-after.json", page: "templates/before-after.html", label: "Before / After refactor", blurb: "A manual loop, then the same work as a diff." },
  { id: "algorithm", file: "examples/algorithm.json", page: "templates/algorithm.html", label: "Explain an algorithm in 3 steps", blurb: "Binary search, one idea per step." },
  { id: "changelog", file: "examples/changelog.json", page: "templates/changelog.html", label: "Release notes / changelog", blurb: "Added, fixed, and changed, one card at a time." },
  { id: "bug-hunt", file: "examples/bug-hunt.json", page: "templates/bug-hunt.html", label: "Bug hunt", blurb: "A bad index, a callout, then the diff that fixes it." },
  { id: "rust-to-blood", file: "examples/rust-to-blood.json", page: "templates/rust-to-blood.html", label: "Rust to Blood", blurb: "The same longer function in Rust, then in Blood." },
  { id: "tip", file: "examples/tip.json", page: "templates/tip.html", label: "Tip of the day", blurb: "A 9:16 tip with a title card." },
];

function langLabel(id) {
  const hit = LANGS.find((pair) => pair[0] === id);
  return hit ? hit[1] : "Code";
}

function snippetSummary(studio) {
  for (const step of studio.steps) {
    if (step.caption) return step.caption;
    if (step.callText) return step.callText;
  }
  const first = studio.steps[0];
  return (first && first.title) || "a short snippet";
}

function generatedCaption() {
  const langs = [];
  for (const step of state.studio.steps) {
    const label = langLabel(step.lang);
    if (!langs.includes(label)) langs.push(label);
  }
  const lang = langs.length > 1 ? langs.join(" to ") : (langs[0] || "Code");
  let text = `${lang}: ${snippetSummary(state.studio)}. Made with Drawcula.`;
  const tag = document.getElementById("share-tag");
  if (tag && tag.checked) text += " #buildinpublic";
  return text;
}

function sharePageUrl() {
  persist();
  return location.href;
}

function currentCaption() {
  const field = document.getElementById("share-caption");
  const typed = field && field.value.trim();
  return typed || generatedCaption();
}

function refreshShareIntents() {
  const caption = currentCaption();
  const url = sharePageUrl();
  const text = `${caption}\n${url}`;
  const setHref = (id, href) => {
    const el = document.getElementById(id);
    if (el) el.href = href;
  };
  setHref("share-x", `https://x.com/intent/post?text=${encodeURIComponent(caption)}&url=${encodeURIComponent(url)}`);
  setHref("share-linkedin", `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`);
  setHref("share-bluesky", `https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`);
  setHref("share-reddit", `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(caption)}`);
  window.__drawculaShare = { caption, url, text };
}

function showSharePanel(exported) {
  const panel = document.getElementById("share-panel");
  if (!panel) return;
  state.lastExport = exported || state.lastExport;
  const caption = document.getElementById("share-caption");
  if (caption) caption.value = generatedCaption();
  const nativeBtn = document.getElementById("native-share");
  if (nativeBtn) nativeBtn.hidden = typeof navigator.share !== "function";
  panel.hidden = false;
  refreshShareIntents();
}

async function loadTemplate(template) {
  const response = await fetch(template.file);
  if (!response.ok) throw new Error(`could not load ${template.file}`);
  state.studio = normalizeStudio(await response.json());
  fillOptions();
  renderSteps();
  studioChanged(false);
  state.timeMs = 0;
  if (state.wasm) syncStudio();
  render();
}

async function applyTemplateQuery() {
  if (location.hash.startsWith("#s=")) return;
  const id = new URLSearchParams(location.search).get("template");
  if (!id) return;
  const template = TEMPLATES.find((item) => item.id === id);
  if (!template) return;
  try {
    const response = await fetch(template.file);
    if (!response.ok) throw new Error(`could not load ${template.file}`);
    state.studio = normalizeStudio(await response.json());
    document.title = `${template.label} — Drawcula`;
  } catch (err) {
    console.error(err);
  }
}

function renderTemplates() {
  const root = document.getElementById("templates");
  if (!root) return;
  root.innerHTML = "";
  for (const template of TEMPLATES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.template = template.id;
    btn.textContent = template.label;
    btn.title = template.blurb;
    btn.addEventListener("click", async () => {
      try {
        await loadTemplate(template);
        setMode("studio");
        setStatus(`${template.label} loaded. ${template.blurb}`);
      } catch (err) {
        setStatus(`Could not load ${template.label}: ${err.message}`, true);
      }
    });
    root.appendChild(btn);
  }
}

async function renderProjects() {
  const root = document.getElementById("projects");
  if (!root) return;
  root.innerHTML = "";
  let projects = [];
  try {
    const response = await fetch("examples/projects.json");
    if (!response.ok) throw new Error("projects");
    projects = await response.json();
  } catch (err) {
    root.textContent = "Project examples could not be loaded.";
    return;
  }
  for (const project of projects) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = project.label;
    btn.title = project.blurb || project.label;
    btn.addEventListener("click", async () => {
      try {
        const response = await fetch(project.file);
        if (!response.ok) throw new Error(`could not load ${project.file}`);
        state.studio = normalizeStudio(await response.json());
        fillOptions();
        renderSteps();
        studioChanged(false);
        setMode("studio");
        setStatus(`${project.label} loaded. ${project.blurb || ""}`.trim());
      } catch (err) {
        setStatus(`Could not load ${project.label}: ${err.message}`, true);
      }
    });
    root.appendChild(btn);
  }
}

function buildSceneButtons() {
  document.getElementById("basics").innerHTML = "";
  document.getElementById("showcase").innerHTML = "";
  SCENES.forEach((scene, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.scene = String(i);
    btn.textContent = scene.title;
    btn.addEventListener("click", () => setScene(i));
    document.getElementById(scene.group).appendChild(btn);
  });
}

function watchPreviewVisibility() {
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    const canvas = activeCanvas();
    const hit = entries.find((entry) => entry.target === canvas);
    if (!hit) return;
    preview.onScreen = hit.isIntersecting;
    updatePreviewVisibility();
  }, { threshold: 0.05 });
  observer.observe(studioCanvas);
  observer.observe(exampleCanvas);
}

function yieldToMain() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function boot() {
  await yieldToMain();
  setReadyControls(false);
  window.__drawculaReady = false;
  if (preview.worker) {
    preview.worker.terminate();
    preview.worker = null;
    preview.ready = false;
    preview.failed = false;
  }
  state.studio = loadStudio();
  await applyTemplateQuery();
  await fillOptionsProgressive();
  await yieldToMain();
  renderPresets();
  await yieldToMain();
  await renderStepsProgressive();
  await yieldToMain();
  buildSceneButtons();
  watchPreviewVisibility();

  try {
    await startPreviewWorker();
  } catch (err) {
    preview.failed = true;
    preview.ready = false;
    if (preview.worker) {
      preview.worker.terminate();
      preview.worker = null;
    }
    await ensureMainWasm();
  }

  await yieldToMain();
  setMode("studio", { autoplay: false });
  if (previewActive()) await waitPreviewFrame();
  persist();
  soundLabel();
  setReadyControls(true);
  document.getElementById("retry").hidden = true;
  window.__drawculaReady = true;
  armAutoplay();
}

document.getElementById("shortcuts-open").addEventListener("click", openShortcuts);
document.getElementById("shortcuts-close").addEventListener("click", closeShortcuts);
document.getElementById("retry").addEventListener("click", () => {
  document.getElementById("retry").hidden = true;
  statusEl.classList.remove("error");
  statusEl.textContent = "Loading the Blood renderer…";
  const stage = document.getElementById("stage-status");
  if (stage) {
    stage.hidden = false;
    stage.textContent = "Loading the Blood renderer…";
  }
  boot().catch(showBootError);
});

document.addEventListener("visibilitychange", () => {
  if (preview.worker && !preview.failed) {
    updatePreviewVisibility();
    return;
  }
  if (document.hidden) {
    state.lastTs = 0;
    stopPreviewAudio();
  } else if (state.playing) {
    requestAnimationFrame(tick);
  }
});

function showBootError(err) {
  console.error(err);
  const message = `Could not start Drawcula: ${err.message}`;
  statusEl.textContent = message;
  statusEl.classList.add("error");
  const stage = document.getElementById("stage-status");
  if (stage) {
    stage.hidden = false;
    stage.textContent = message;
  }
  const retry = document.getElementById("retry");
  if (retry) retry.hidden = false;
  setReadyControls(false);
  window.__drawculaReady = false;
  window.__drawculaError = String(err);
}

boot().catch(showBootError);
