// Preview renderer. Keeps WebAssembly painting off the Studio main thread.
const THEME_IDS = {
  vampire: 0, crypt: 1, parchment: 2, nosferatu: 3, midnight: 4,
  candlelight: 5, monokai: 6, "github-dark": 7, "github-light": 8,
};
let wasm = null;
let handle = 0n;
let ptr = 0;
let bufPixels = 0;
let width = 1280;
let height = 720;
let mode = "studio";
let scene = 0;
let studio = null;
let timeMs = 0;
let durationMs = 0;
let playing = false;
let lastTs = 0;
let timer = 0;
let visible = true;
let configured = false;
let epoch = 0;
const canvas = new OffscreenCanvas(1280, 720);
const ctx = canvas.getContext("2d", { alpha: false });

function themeId(name) {
  return Object.prototype.hasOwnProperty.call(THEME_IDS, name) ? THEME_IDS[name] : 0;
}

function bgId(name) {
  if (name === "solid") return 1;
  if (name === "transparent") return 2;
  return 0;
}

function writeBytes(str) {
  const bytes = new TextEncoder().encode(str);
  const at = wasm.blood_alloc(Math.max(bytes.length, 1), 16) >>> 0;
  if (!at) throw new Error("could not allocate snippet memory");
  new Uint8Array(wasm.memory.buffer, at, bytes.length).set(bytes);
  return { ptr: at, len: bytes.length };
}

function ensureBuffer(nextW, nextH) {
  const pixels = nextW * nextH * 4;
  if (ptr && bufPixels === pixels && width === nextW && height === nextH) return;
  ptr = wasm.blood_alloc(pixels + 8, 16) >>> 0;
  if (!ptr) throw new Error("could not allocate frame memory");
  bufPixels = pixels;
  width = nextW;
  height = nextH;
  canvas.width = nextW;
  canvas.height = nextH;
}

function tagFrame() {
  const view = new DataView(wasm.memory.buffer);
  view.setUint32(ptr + bufPixels, width, true);
  view.setUint32(ptr + bufPixels + 4, height, true);
}

function syncStudio() {
  wasm.drawcula_studio_reset(handle);
  const stepMs = Math.round(Number(studio.stepSec) * 1000);
  wasm.drawcula_studio_config(
    handle,
    themeId(studio.theme),
    studio.aspect === "9:16" ? 1 : studio.aspect === "1:1" ? 2 : 0,
    stepMs,
    studio.typeFirst ? 1 : 0,
    (studio.glow ? 1 : 0) + (studio.drip ? 2 : 0) + (studio.embers ? 4 : 0),
  );
  wasm.drawcula_studio_look(handle, studio.fontPct >>> 0, studio.lineNumbers ? 1 : 0, studio.res === "1080" ? 1 : 0);
  wasm.drawcula_studio_frame(handle, studio.watermark ? 1 : 0, studio.chrome >>> 0, studio.pad >>> 0);
  if (wasm.drawcula_studio_style) wasm.drawcula_studio_style(handle, bgId(studio.bg), studio.radius >>> 0);
  if (wasm.drawcula_studio_kit) {
    const speed = Number(studio.speed);
    const pct = Number.isFinite(speed) ? Math.round(Math.min(2, Math.max(0.5, speed)) * 100) : 100;
    wasm.drawcula_studio_kit(handle, studio.intro ? 1 : 0, studio.outro ? 1 : 0, studio.lower ? 1 : 0, studio.cardStyle >>> 0, pct);
    const title = writeBytes(studio.cardTitle || "");
    const subtitle = writeBytes(studio.cardSubtitle || "");
    const author = writeBytes(studio.handle || "");
    const repo = writeBytes(studio.repo || "");
    wasm.drawcula_studio_credit(handle, title.ptr, title.len, subtitle.ptr, subtitle.len, author.ptr, author.len, repo.ptr, repo.len);
  }
  for (const step of studio.steps) {
    const lang = writeBytes(step.lang);
    const title = writeBytes(step.title || "snippet");
    const code = writeBytes(step.code || "");
    wasm.drawcula_studio_push(handle, lang.ptr, lang.len, title.ptr, title.len, code.ptr, code.len);
    const token = writeBytes(step.callToken || "");
    const note = writeBytes(step.callText || "");
    wasm.drawcula_studio_mark(handle, step.diff ? 1 : 0, step.callLine >>> 0, token.ptr, token.len, note.ptr, note.len);
    const caption = writeBytes(step.caption || "");
    wasm.drawcula_studio_caption(handle, caption.ptr, caption.len);
  }
  durationMs = wasm.drawcula_studio_duration_ms(handle);
  ensureBuffer(wasm.drawcula_studio_width(handle), wasm.drawcula_studio_height(handle));
}

function paint() {
  if (mode === "studio") {
    tagFrame();
    wasm.drawcula_studio_render(handle, ptr, bufPixels + 8, timeMs >>> 0);
  } else {
    ensureBuffer(wasm.drawcula_width(), wasm.drawcula_height());
    tagFrame();
    wasm.drawcula_render(handle, ptr, bufPixels + 8, timeMs >>> 0, scene >>> 0);
  }
  const pixels = new Uint8ClampedArray(wasm.memory.buffer, ptr, width * height * 4);
  if (mode === "studio" && studio && studio.bg === "transparent") {
    const shown = new Uint8ClampedArray(pixels);
    for (let i = 0; i < shown.length; i += 4) {
      if (shown[i + 3] === 0) {
        const p = i / 4;
        const x = p % width;
        const y = Math.floor(p / width);
        const on = ((x >> 3) + (y >> 3)) & 1;
        shown[i] = on ? 42 : 24;
        shown[i + 1] = on ? 42 : 24;
        shown[i + 2] = on ? 46 : 26;
        shown[i + 3] = 255;
      }
    }
    ctx.putImageData(new ImageData(shown, width, height), 0, 0);
  } else {
    ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
  }
}

function postFrame(force) {
  if (!configured) return;
  if (!visible && !force) return;
  paint();
  const bitmap = canvas.transferToImageBitmap();
  self.postMessage({
    type: "frame",
    bitmap,
    timeMs,
    durationMs,
    width,
    height,
    playing,
    epoch,
  }, [bitmap]);
}

function stopLoop() {
  playing = false;
  lastTs = 0;
  if (timer) {
    clearTimeout(timer);
    timer = 0;
  }
}

function startPlaying() {
  playing = true;
  if (!visible) return;
  postFrame(true);
  lastTs = performance.now();
  timer = setTimeout(loop, 32);
}

function loop() {
  timer = 0;
  if (!playing || !visible) return;
  const now = performance.now();
  if (!lastTs) lastTs = now;
  const dt = now - lastTs;
  if (dt < 32) {
    timer = setTimeout(loop, 32 - dt);
    return;
  }
  lastTs = now;
  timeMs = Math.min(durationMs, timeMs + dt);
  postFrame();
  if (timeMs >= durationMs) {
    playing = false;
    self.postMessage({ type: "ended", timeMs, durationMs, epoch });
    return;
  }
  timer = setTimeout(loop, 32);
}

async function loadWasm() {
  const response = await fetch(new URL("drawcula.wasm", self.location.href));
  if (!response.ok) throw new Error("could not load drawcula.wasm (" + response.status + ")");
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

async function boot() {
  const { instance } = await loadWasm();
  wasm = instance.exports;
  if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();
  handle = wasm.drawcula_init();
  self.postMessage({ type: "ready" });
}

self.onmessage = (ev) => {
  const msg = ev.data || {};
  try {
    if (typeof msg.epoch === "number") epoch = msg.epoch;
    if (msg.type === "visible") {
      visible = !!msg.visible;
      if (visible && wasm && configured) {
        if (playing) startPlaying();
        else postFrame(true);
      }
      return;
    }
    if (!wasm) return;
    if (msg.type === "studio") {
      mode = "studio";
      studio = msg.studio;
      configured = true;
      syncStudio();
      timeMs = Math.min(msg.timeMs || 0, durationMs);
      stopLoop();
      if (msg.playing) startPlaying();
      else postFrame(true);
    } else if (msg.type === "scene") {
      mode = "examples";
      scene = msg.scene >>> 0;
      configured = true;
      durationMs = wasm.drawcula_duration_ms(scene);
      timeMs = Math.min(msg.timeMs || 0, durationMs);
      stopLoop();
      if (msg.playing) startPlaying();
      else postFrame(true);
    } else if (msg.type === "seek") {
      timeMs = Math.min(Math.max(0, msg.timeMs || 0), durationMs);
      stopLoop();
      postFrame(true);
    } else if (msg.type === "play") {
      if (timeMs >= durationMs) timeMs = 0;
      stopLoop();
      startPlaying();
    } else if (msg.type === "pause") {
      stopLoop();
      postFrame(true);
    } else if (msg.type === "halt") {
      stopLoop();
    }
  } catch (err) {
    self.postMessage({ type: "error", message: String(err && err.message ? err.message : err) });
  }
};

boot().catch((err) => {
  self.postMessage({ type: "error", message: String(err && err.message ? err.message : err) });
});
