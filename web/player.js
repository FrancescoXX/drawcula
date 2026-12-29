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

const STORE_KEY = "drawcula-studio-v1";
const LANGS = [
  ["blood", "Blood"],
  ["rust", "Rust"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["python", "Python"],
  ["go", "Go"],
];

const DEFAULT_STUDIO = {
  theme: "vampire",
  aspect: "16:9",
  stepSec: 4.5,
  typeFirst: true,
  glow: true,
  drip: true,
  embers: true,
  steps: [
    {
      lang: "rust",
      title: "longer.rs",
      code: "fn longer<'a>(x: &'a str, y: &'a str) -> &'a str {\n    if x.len() >= y.len() { x } else { y }\n}\n",
    },
    {
      lang: "blood",
      title: "longer.blood",
      code: "fn longer(x: str, y: str) -> view str {\n    if x.len() >= y.len() { x } else { y }\n}\n",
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
};

function cloneStudio(src) {
  return {
    theme: src.theme,
    aspect: src.aspect,
    stepSec: src.stepSec,
    typeFirst: !!src.typeFirst,
    glow: src.glow !== false,
    drip: src.drip !== false,
    embers: src.embers !== false,
    steps: src.steps.map((step) => ({ lang: step.lang, title: step.title, code: step.code })),
  };
}

function setStatus(text) {
  (state.mode === "studio" ? statusEl : exampleStatus).textContent = text;
}

function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function themeId(name) {
  if (name === "crypt") return 1;
  if (name === "parchment") return 2;
  return 0;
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
  document.getElementById("studio-stage").classList.toggle("portrait", state.mode === "studio" && height > width);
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
    state.studio.aspect === "9:16" ? 1 : 0,
    stepMs,
    state.studio.typeFirst ? 1 : 0,
    (state.studio.glow ? 1 : 0) + (state.studio.drip ? 2 : 0) + (state.studio.embers ? 4 : 0),
  );
  for (const step of state.studio.steps) {
    const lang = writeBytes(step.lang);
    const title = writeBytes(step.title || "snippet");
    const code = writeBytes(step.code || "");
    e.drawcula_studio_push(state.handle, lang.ptr, lang.len, title.ptr, title.len, code.ptr, code.len);
  }
  state.durationMs = e.drawcula_studio_duration_ms(state.handle);
  ensureBuffer(e.drawcula_studio_width(state.handle), e.drawcula_studio_height(state.handle));
}

function render() {
  const e = state.wasm;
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
  ctx.putImageData(new ImageData(pixels, state.width, state.height), 0, 0);
  const dur = state.durationMs || 1;
  const bar = state.mode === "studio" ? scrub : exampleScrub;
  const label = state.mode === "studio" ? clock : exampleClock;
  bar.value = String(Math.round((state.timeMs / dur) * 1000));
  label.textContent = `${formatTime(state.timeMs)} / ${formatTime(state.durationMs)}`;
}

function tick(ts) {
  if (!state.playing) return;
  if (!state.lastTs) state.lastTs = ts;
  const dt = ts - state.lastTs;
  state.lastTs = ts;
  state.timeMs = Math.min(state.durationMs, state.timeMs + dt);
  render();
  if (state.timeMs >= state.durationMs) {
    state.playing = false;
    playLabel();
    return;
  }
  requestAnimationFrame(tick);
}

function playLabel() {
  const btn = state.mode === "studio" ? playBtn : examplePlay;
  btn.textContent = state.playing ? "Pause" : "Play";
}

function playPause() {
  if (state.exporting) return;
  if (state.timeMs >= state.durationMs) state.timeMs = 0;
  state.playing = !state.playing;
  state.lastTs = 0;
  playLabel();
  if (state.playing) requestAnimationFrame(tick);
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
    theme: raw.theme === "crypt" || raw.theme === "parchment" ? raw.theme : "vampire",
    aspect: raw.aspect === "9:16" ? "9:16" : "16:9",
    stepSec: Math.min(12, Math.max(1.5, Number(raw.stepSec) || 4.5)),
    typeFirst: raw.typeFirst !== false,
    glow: raw.glow !== false,
    drip: raw.drip !== false,
    embers: raw.embers !== false,
    steps: raw.steps.slice(0, 12).map((step) => ({
      lang: langs.has(step.lang) ? step.lang : "blood",
      title: String(step.title || "snippet").slice(0, 64),
      code: String(step.code || "").slice(0, 8000),
    })),
  };
}

function renderSteps() {
  stepsEl.innerHTML = "";
  state.studio.steps.forEach((step, index) => {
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
      <select data-field="lang">${options}</select>
      <input data-field="title" value="">
      <textarea data-field="code" spellcheck="false"></textarea>
    `;
    card.querySelector('[data-field="title"]').value = step.title;
    card.querySelector('[data-field="code"]').value = step.code;
    card.querySelector('[data-field="lang"]').addEventListener("change", (ev) => {
      step.lang = ev.target.value;
      studioChanged(false);
    });
    card.querySelector('[data-field="title"]').addEventListener("input", (ev) => {
      step.title = ev.target.value;
      studioChanged(false);
    });
    card.querySelector('[data-field="code"]').addEventListener("input", (ev) => {
      step.code = ev.target.value;
      studioChanged(false);
    });
    card.querySelector('[data-act="up"]').addEventListener("click", () => moveStep(index, -1));
    card.querySelector('[data-act="down"]').addEventListener("click", () => moveStep(index, 1));
    card.querySelector('[data-act="remove"]').addEventListener("click", () => {
      state.studio.steps.splice(index, 1);
      studioChanged(true);
    });
    stepsEl.appendChild(card);
  });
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
  persist();
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (state.mode !== "studio" || !state.wasm) return;
    const keep = state.timeMs;
    syncStudio();
    state.timeMs = Math.min(keep, state.durationMs);
    render();
  }, 80);
}

function fillOptions() {
  document.getElementById("theme").value = state.studio.theme;
  document.getElementById("aspect").value = state.studio.aspect;
  document.getElementById("step-sec").value = String(state.studio.stepSec);
  document.getElementById("type-first").checked = state.studio.typeFirst;
  document.getElementById("fx-glow").checked = state.studio.glow;
  document.getElementById("fx-drip").checked = state.studio.drip;
  document.getElementById("fx-embers").checked = state.studio.embers;
}

const PRESETS = [
  {
    id: "rust-blood",
    label: "Rust to Blood",
    studio: DEFAULT_STUDIO,
  },
  {
    id: "refactor",
    label: "Before / after refactor",
    studio: {
      theme: "crypt",
      aspect: "16:9",
      stepSec: 4.5,
      typeFirst: true,
      glow: true,
      drip: true,
      embers: true,
      steps: [
        { lang: "javascript", title: "before.js", code: "function total(items) {\n  let n = 0\n  for (let i = 0; i < items.length; i++) {\n    n = n + items[i].price\n  }\n  return n\n}\n" },
        { lang: "javascript", title: "after.js", code: "function total(items) {\n  return items.reduce((n, item) => n + item.price, 0)\n}\n" },
      ],
    },
  },
  {
    id: "bugfix",
    label: "Bug fix",
    studio: {
      theme: "vampire",
      aspect: "16:9",
      stepSec: 4.5,
      typeFirst: true,
      glow: true,
      drip: true,
      embers: true,
      steps: [
        { lang: "python", title: "before.py", code: "def last(items):\n    return items[len(items)]\n" },
        { lang: "python", title: "after.py", code: "def last(items):\n    return items[len(items) - 1]\n" },
      ],
    },
  },
  {
    id: "hello5",
    label: "Hello World in 5 languages",
    studio: {
      theme: "parchment",
      aspect: "16:9",
      stepSec: 3.5,
      typeFirst: true,
      glow: true,
      drip: true,
      embers: false,
      steps: [
        { lang: "blood", title: "hello.blood", code: "pub fn main() {\n    print(\"hello\")\n}\n" },
        { lang: "rust", title: "hello.rs", code: "fn main() {\n    println!(\"hello\");\n}\n" },
        { lang: "javascript", title: "hello.js", code: "console.log(\"hello\")\n" },
        { lang: "python", title: "hello.py", code: "print(\"hello\")\n" },
        { lang: "go", title: "hello.go", code: "func main() {\n    println(\"hello\")\n}\n" },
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
      state.studio = cloneStudio(preset.studio);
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
  const file = readName(state.wasm.drawcula_scene_file, scene);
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
  state.durationMs = state.wasm.drawcula_duration_ms(index);
  state.timeMs = 0;
  state.playing = !state.exporting;
  state.lastTs = 0;
  playLabel();
  for (const btn of document.querySelectorAll(".scene-list button")) {
    btn.setAttribute("aria-pressed", btn.dataset.scene === String(index) ? "true" : "false");
  }
  showSource(index);
  render();
  if (state.playing) requestAnimationFrame(tick);
}

function setMode(mode) {
  state.mode = mode;
  state.playing = false;
  state.timeMs = 0;
  state.lastTs = 0;
  document.getElementById("studio-view").hidden = mode !== "studio";
  document.getElementById("examples-view").hidden = mode !== "examples";
  document.querySelector(".hero").hidden = mode !== "studio";
  document.getElementById("presets").hidden = mode !== "studio";
  document.getElementById("tab-studio").setAttribute("aria-selected", mode === "studio" ? "true" : "false");
  document.getElementById("tab-examples").setAttribute("aria-selected", mode === "examples" ? "true" : "false");
  if (mode === "studio") {
    syncStudio();
    state.playing = true;
    playLabel();
    render();
    requestAnimationFrame(tick);
    setStatus("Ready. Space plays or pauses.");
  } else {
    setScene(state.scene);
    exampleStatus.textContent = "Pick a scene. The source panel shows the Blood that paints it.";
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

async function exportWebCodecs() {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
    throw new Error("WebCodecs is not available");
  }
  const canvas = activeCanvas();
  const config = {
    codec: "vp8",
    width: state.width,
    height: state.height,
    bitrate: 4_000_000,
    framerate: 30,
  };
  const support = await VideoEncoder.isConfigSupported(config);
  if (!support.supported) throw new Error("VP8 encoding is not supported");
  const chunks = [];
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      chunks.push({ data, timestamp: chunk.timestamp, type: chunk.type });
    },
    error: (err) => { throw err; },
  });
  encoder.configure(config);
  const fps = 30;
  const frames = Math.max(1, Math.round((state.durationMs / 1000) * fps));
  state.playing = false;
  playLabel();
  for (let i = 0; i < frames; i++) {
    state.timeMs = Math.min(state.durationMs, Math.round((i / fps) * 1000));
    render();
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / fps) });
    encoder.encode(frame, { keyFrame: i % fps === 0 });
    frame.close();
    if (i % 10 === 0) {
      setStatus(`Exporting frame ${i + 1} / ${frames}`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  await encoder.flush();
  encoder.close();
  if (chunks.length === 0) throw new Error("encoder produced no frames");
  return muxWebm(chunks, state.width, state.height, state.durationMs);
}

async function exportMediaRecorder() {
  const canvas = activeCanvas();
  if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
    throw new Error("MediaRecorder is not available");
  }
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm";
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
  return new Blob(parts, { type: "video/webm" });
}

async function exportVideo(button) {
  if (state.exporting) return;
  state.exporting = true;
  button.disabled = true;
  setStatus("Exporting…");
  try {
    let blob;
    let how = "WebCodecs";
    try {
      blob = await exportWebCodecs();
    } catch (err) {
      how = "MediaRecorder";
      setStatus(`WebCodecs unavailable (${err.message}). Falling back…`);
      blob = await exportMediaRecorder();
    }
    const name = state.mode === "studio" ? "drawcula-studio.webm" : `drawcula-${readName(state.wasm.drawcula_scene_name, state.scene)}.webm`;
    downloadBlob(blob, name);
    setStatus(`Exported ${name} with ${how} (${Math.round(blob.size / 1024)} KB)`);
    window.__drawculaExport = { ok: true, how, size: blob.size, name, width: state.width, height: state.height };
  } catch (err) {
    console.error(err);
    setStatus(`Export failed: ${err.message}`);
    window.__drawculaExport = { ok: false, error: String(err) };
  } finally {
    state.exporting = false;
    button.disabled = false;
    render();
  }
}

playBtn.addEventListener("click", playPause);
examplePlay.addEventListener("click", playPause);
scrub.addEventListener("input", () => {
  state.playing = false;
  playLabel();
  state.timeMs = (Number(scrub.value) / 1000) * state.durationMs;
  render();
});
exampleScrub.addEventListener("input", () => {
  state.playing = false;
  playLabel();
  state.timeMs = (Number(exampleScrub.value) / 1000) * state.durationMs;
  render();
});
exportBtn.addEventListener("click", () => exportVideo(exportBtn));
exampleExport.addEventListener("click", () => exportVideo(exampleExport));

document.getElementById("tab-studio").addEventListener("click", () => setMode("studio"));
document.getElementById("tab-examples").addEventListener("click", () => setMode("examples"));
document.getElementById("add-step").addEventListener("click", () => {
  if (state.studio.steps.length >= 12) return;
  state.studio.steps.push({ lang: "blood", title: "snippet.blood", code: "" });
  studioChanged(true);
});
document.getElementById("theme").addEventListener("change", (ev) => {
  state.studio.theme = ev.target.value;
  studioChanged(false);
});
document.getElementById("aspect").addEventListener("change", (ev) => {
  state.studio.aspect = ev.target.value;
  studioChanged(false);
});
document.getElementById("step-sec").addEventListener("change", (ev) => {
  state.studio.stepSec = Math.min(12, Math.max(1.5, Number(ev.target.value) || 4.5));
  ev.target.value = String(state.studio.stepSec);
  studioChanged(false);
});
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
document.getElementById("copy-link").addEventListener("click", async () => {
  persist();
  try {
    await navigator.clipboard.writeText(location.href);
    setStatus("Share link copied.");
  } catch (err) {
    setStatus("Copy the address bar to share this setup.");
  }
});

window.addEventListener("keydown", (ev) => {
  const tag = ev.target && ev.target.tagName;
  if (ev.code === "Space" && tag !== "TEXTAREA" && tag !== "INPUT" && tag !== "SELECT") {
    ev.preventDefault();
    playPause();
  }
});

async function boot() {
  const response = await fetch("drawcula.wasm");
  if (!response.ok) throw new Error(`could not load drawcula.wasm (${response.status})`);
  const bytes = await response.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const e = instance.exports;
  if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  state.wasm = e;
  state.handle = e.drawcula_init();
  state.ptrName = e.blood_alloc(96, 16) >>> 0;
  if (!state.ptrName) throw new Error("could not allocate name memory");

  state.studio = loadStudio();
  fillOptions();
  renderPresets();
  renderSteps();
  persist();

  const count = e.drawcula_scene_count();
  for (let i = 0; i < count; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.scene = String(i);
    btn.textContent = readName(e.drawcula_scene_title, i);
    btn.addEventListener("click", () => setScene(i));
    const group = e.drawcula_scene_group(i) === 1 ? "showcase" : "basics";
    document.getElementById(group).appendChild(btn);
  }

  setMode("studio");
  window.__drawculaReady = true;
}

boot().catch((err) => {
  console.error(err);
  statusEl.textContent = `Could not start Drawcula: ${err.message}`;
  window.__drawculaReady = false;
  window.__drawculaError = String(err);
});
