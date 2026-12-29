const canvas = document.getElementById("view");
const ctx = canvas.getContext("2d", { alpha: false });
const playBtn = document.getElementById("play");
const scrub = document.getElementById("scrub");
const clock = document.getElementById("clock");
const exportBtn = document.getElementById("export");
const statusEl = document.getElementById("status");
const sceneNav = document.getElementById("scenes");

const state = {
  wasm: null,
  handle: 0n,
  ptr: 0,
  width: 1280,
  height: 720,
  scene: 0,
  timeMs: 0,
  durationMs: 0,
  playing: false,
  lastTs: 0,
  exporting: false,
};

function setStatus(text) {
  statusEl.textContent = text;
}

function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function sceneName(index) {
  const buf = new Uint8Array(state.wasm.memory.buffer, state.ptrName, 64);
  const n = state.wasm.drawcula_scene_name(index, state.ptrName, 64);
  return new TextDecoder().decode(buf.subarray(0, n));
}

function render() {
  const e = state.wasm;
  e.drawcula_render(state.handle, state.ptr, state.width * state.height * 4, state.timeMs >>> 0, state.scene >>> 0);
  const pixels = new Uint8ClampedArray(e.memory.buffer, state.ptr, state.width * state.height * 4);
  const image = new ImageData(pixels, state.width, state.height);
  ctx.putImageData(image, 0, 0);
  const dur = state.durationMs || 1;
  scrub.value = String(Math.round((state.timeMs / dur) * 1000));
  clock.textContent = `${formatTime(state.timeMs)} / ${formatTime(state.durationMs)}`;
}

function setScene(index) {
  state.scene = index;
  if (!state.exporting) setStatus("Ready. Space plays or pauses.");
  state.durationMs = state.wasm.drawcula_duration_ms(index);
  state.timeMs = 0;
  state.playing = !state.exporting;
  state.lastTs = 0;
  playBtn.textContent = state.playing ? "Pause" : "Play";
  for (const btn of sceneNav.querySelectorAll("button")) {
    btn.setAttribute("aria-pressed", btn.dataset.scene === String(index) ? "true" : "false");
  }
  render();
  if (state.playing) requestAnimationFrame(tick);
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
    playBtn.textContent = "Play";
    return;
  }
  requestAnimationFrame(tick);
}

playBtn.addEventListener("click", () => {
  if (state.exporting) return;
  if (state.timeMs >= state.durationMs) state.timeMs = 0;
  state.playing = !state.playing;
  state.lastTs = 0;
  playBtn.textContent = state.playing ? "Pause" : "Play";
  if (state.playing) requestAnimationFrame(tick);
});

scrub.addEventListener("input", () => {
  state.playing = false;
  playBtn.textContent = "Play";
  state.timeMs = (Number(scrub.value) / 1000) * state.durationMs;
  render();
});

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
  const wasPlaying = state.playing;
  state.playing = false;
  playBtn.textContent = "Play";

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
  state.playing = wasPlaying;
  if (chunks.length === 0) throw new Error("encoder produced no frames");
  return muxWebm(chunks, state.width, state.height, state.durationMs);
}

async function exportMediaRecorder() {
  if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
    throw new Error("MediaRecorder is not available");
  }
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
    ? "video/webm;codecs=vp8"
    : "video/webm";
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const parts = [];
  recorder.ondataavailable = (ev) => { if (ev.data.size) parts.push(ev.data); };
  const done = new Promise((resolve) => { recorder.onstop = resolve; });
  state.timeMs = 0;
  state.playing = true;
  state.lastTs = 0;
  playBtn.textContent = "Pause";
  recorder.start();
  requestAnimationFrame(tick);
  await new Promise((r) => setTimeout(r, state.durationMs + 250));
  state.playing = false;
  playBtn.textContent = "Play";
  recorder.stop();
  await done;
  return new Blob(parts, { type: "video/webm" });
}

exportBtn.addEventListener("click", async () => {
  if (state.exporting) return;
  state.exporting = true;
  exportBtn.disabled = true;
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
    const name = `drawcula-${sceneName(state.scene)}.webm`;
    downloadBlob(blob, name);
    setStatus(`Exported ${name} with ${how} (${Math.round(blob.size / 1024)} KB)`);
    window.__drawculaExport = { ok: true, how, size: blob.size, name };
  } catch (err) {
    console.error(err);
    setStatus(`Export failed: ${err.message}`);
    window.__drawculaExport = { ok: false, error: String(err) };
  } finally {
    state.exporting = false;
    exportBtn.disabled = false;
    render();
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
  state.width = e.drawcula_width();
  state.height = e.drawcula_height();
  canvas.width = state.width;
  canvas.height = state.height;
  state.handle = e.drawcula_init();
  const pixels = state.width * state.height * 4;
  state.ptr = e.blood_alloc(pixels, 16) >>> 0;
  state.ptrName = e.blood_alloc(64, 16) >>> 0;
  if (!state.ptr || !state.ptrName) throw new Error("could not allocate frame memory");

  const count = e.drawcula_scene_count();
  for (let i = 0; i < count; i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.scene = String(i);
    btn.textContent = sceneName(i);
    btn.addEventListener("click", () => setScene(i));
    sceneNav.appendChild(btn);
  }
  setScene(0);
  setStatus("Ready. Space plays or pauses.");
  window.__drawculaReady = true;
}

window.addEventListener("keydown", (ev) => {
  if (ev.code === "Space") {
    ev.preventDefault();
    playBtn.click();
  }
});

boot().catch((err) => {
  console.error(err);
  setStatus(`Could not start Drawcula: ${err.message}`);
  window.__drawculaReady = false;
  window.__drawculaError = String(err);
});
