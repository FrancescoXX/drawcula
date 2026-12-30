// Headless Studio renderer. The CLI loads this page and calls window.drawculaRender.
(function () {
  const THEME_IDS = {
    vampire: 0, crypt: 1, parchment: 2, nosferatu: 3, midnight: 4,
    candlelight: 5, monokai: 6, "github-dark": 7, "github-light": 8,
  };
  const THEME_BG = {
    vampire: "#14080c", nosferatu: "#08080a", midnight: "#060a18", crypt: "#070b14",
    candlelight: "#faf2e2", parchment: "#f3e6d4", monokai: "#272822",
    "github-dark": "#0d1117", "github-light": "#f6f8fa",
  };
  const LANGS = new Set([
    "blood", "rust", "javascript", "typescript", "python", "go", "c", "cpp", "java",
    "kotlin", "swift", "zig", "csharp", "php", "ruby", "sql", "bash", "html", "css",
    "json", "yaml", "toml", "markdown", "dockerfile",
  ]);

  function normalizeStudio(raw) {
    if (!raw || !Array.isArray(raw.steps) || raw.steps.length === 0) {
      throw new Error("project JSON needs a steps array");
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
      gifFps: [8, 12, 15].includes(Number(raw.gifFps)) ? Number(raw.gifFps) : 12,
      watermark: raw.watermark !== false,
      chrome: raw.chrome === 1 || raw.chrome === 2 ? raw.chrome : 0,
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
      keySounds: raw.keySounds !== false,
      keyStyle: raw.keyStyle === "typewriter" ? "typewriter" : "soft",
      keyVolume: Number.isFinite(Number(raw.keyVolume)) ? Math.min(100, Math.max(0, Number(raw.keyVolume))) : 42,
      music: raw.music === true,
      musicVolume: Number.isFinite(Number(raw.musicVolume)) ? Math.min(100, Math.max(0, Number(raw.musicVolume))) : 22,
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

  function hexRgb(hex) {
    const n = hex.replace("#", "");
    return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
  }

  async function loadWasm() {
    const response = await fetch("/web/drawcula.wasm");
    if (!response.ok) throw new Error("could not load web/drawcula.wasm. Build it with blood build first.");
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const wasm = instance.exports;
    if (wasm.__wasm_call_ctors) wasm.__wasm_call_ctors();
    return wasm;
  }

  function writeBytes(wasm, str) {
    const bytes = new TextEncoder().encode(str);
    const ptr = wasm.blood_alloc(Math.max(bytes.length, 1), 16) >>> 0;
    if (!ptr) throw new Error("could not allocate snippet memory");
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    return { ptr, len: bytes.length };
  }

  function syncStudio(wasm, handle, studio) {
    wasm.drawcula_studio_reset(handle);
    const stepMs = Math.round(Number(studio.stepSec) * 1000);
    wasm.drawcula_studio_config(
      handle,
      THEME_IDS[studio.theme] || 0,
      studio.aspect === "9:16" ? 1 : studio.aspect === "1:1" ? 2 : 0,
      stepMs,
      studio.typeFirst ? 1 : 0,
      (studio.glow ? 1 : 0) + (studio.drip ? 2 : 0) + (studio.embers ? 4 : 0),
    );
    wasm.drawcula_studio_look(handle, studio.fontPct >>> 0, studio.lineNumbers ? 1 : 0, studio.res === "1080" ? 1 : 0);
    wasm.drawcula_studio_frame(handle, studio.watermark ? 1 : 0, studio.chrome >>> 0, studio.pad >>> 0);
    if (wasm.drawcula_studio_style) wasm.drawcula_studio_style(handle, studio.bg === "solid" ? 1 : studio.bg === "transparent" ? 2 : 0, studio.radius >>> 0);
    if (wasm.drawcula_studio_kit) {
      const pct = Math.round((Number(studio.speed) || 1) * 100);
      wasm.drawcula_studio_kit(handle, studio.intro ? 1 : 0, studio.outro ? 1 : 0, studio.lower ? 1 : 0, studio.cardStyle >>> 0, pct);
      const title = writeBytes(wasm, studio.cardTitle || "");
      const subtitle = writeBytes(wasm, studio.cardSubtitle || "");
      const author = writeBytes(wasm, studio.handle || "");
      const repo = writeBytes(wasm, studio.repo || "");
      wasm.drawcula_studio_credit(handle, title.ptr, title.len, subtitle.ptr, subtitle.len, author.ptr, author.len, repo.ptr, repo.len);
    }
    for (const step of studio.steps) {
      const lang = writeBytes(wasm, step.lang);
      const title = writeBytes(wasm, step.title || "snippet");
      const code = writeBytes(wasm, step.code || "");
      wasm.drawcula_studio_push(handle, lang.ptr, lang.len, title.ptr, title.len, code.ptr, code.len);
      const token = writeBytes(wasm, step.callToken || "");
      const note = writeBytes(wasm, step.callText || "");
      wasm.drawcula_studio_mark(handle, step.diff ? 1 : 0, step.callLine >>> 0, token.ptr, token.len, note.ptr, note.len);
      const caption = writeBytes(wasm, step.caption || "");
      wasm.drawcula_studio_caption(handle, caption.ptr, caption.len);
    }
    const width = wasm.drawcula_studio_width(handle);
    const height = wasm.drawcula_studio_height(handle);
    const pixels = width * height * 4;
    const ptr = wasm.blood_alloc(pixels + 8, 16) >>> 0;
    if (!ptr) throw new Error("could not allocate frame memory");
    return {
      width,
      height,
      ptr,
      pixels,
      durationMs: wasm.drawcula_studio_duration_ms(handle),
    };
  }

  function paint(wasm, handle, frame, studio, canvas, timeMs, bakeTransparent) {
    const view = new DataView(wasm.memory.buffer);
    view.setUint32(frame.ptr + frame.pixels, frame.width, true);
    view.setUint32(frame.ptr + frame.pixels + 4, frame.height, true);
    wasm.drawcula_studio_render(handle, frame.ptr, frame.pixels + 8, timeMs >>> 0);
    const pixels = new Uint8ClampedArray(wasm.memory.buffer, frame.ptr, frame.pixels);
    const shown = new Uint8ClampedArray(pixels);
    if (studio.bg === "transparent" && bakeTransparent) {
      const fill = hexRgb(THEME_BG[studio.theme] || THEME_BG.vampire);
      for (let i = 0; i < shown.length; i += 4) {
        if (shown[i + 3] === 0) {
          shown[i] = fill[0];
          shown[i + 1] = fill[1];
          shown[i + 2] = fill[2];
          shown[i + 3] = 255;
        }
      }
    }
    canvas.width = frame.width;
    canvas.height = frame.height;
    const ctx = canvas.getContext("2d", { alpha: studio.bg === "transparent" && !bakeTransparent });
    ctx.putImageData(new ImageData(shown, frame.width, frame.height), 0, 0);
  }

  async function pickAvc(canvas) {
    const codecs = ["avc1.42001f", "avc1.4d001f", "avc1.640028", "avc1.4d0028"];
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
    throw new Error("H.264 encoding is not supported in this browser");
  }

  async function encodeMp4(wasm, handle, frame, studio, canvas, audioOn) {
    const config = await pickAvc(canvas);
    const fps = 30;
    const frames = Math.max(1, Math.round((frame.durationMs / 1000) * fps));
    const chunks = [];
    let description = null;
    let encoderError = null;
    const encoder = new VideoEncoder({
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
    for (let i = 0; i < frames; i++) {
      if (encoderError) throw encoderError;
      const timeMs = Math.min(frame.durationMs, Math.round((i / fps) * 1000));
      paint(wasm, handle, frame, studio, canvas, timeMs, true);
      const videoFrame = new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / fps) });
      encoder.encode(videoFrame, { keyFrame: i % fps === 0 });
      videoFrame.close();
    }
    await encoder.flush();
    encoder.close();
    if (encoderError) throw encoderError;
    if (!chunks.length) throw new Error("encoder produced no frames");
    let audio = null;
    if (audioOn && window.DrawculaAudio && DrawculaAudio.wantsAudio(studio)) {
      audio = await DrawculaAudio.soundtrackForExport(studio, frame.durationMs);
    }
    const blob = muxMp4(chunks, canvas.width, canvas.height, fps, description, audio);
    return { blob, width: canvas.width, height: canvas.height, audio: !!audio, durationMs: frame.durationMs };
  }

  async function encodeGifFile(wasm, handle, frame, studio, canvas) {
    const fps = studio.gifFps || 12;
    const frames = Math.max(1, Math.round((frame.durationMs / 1000) * fps));
    const scale = Math.min(1, 640 / Math.max(frame.width, frame.height));
    const width = Math.max(2, Math.round(frame.width * scale));
    const height = Math.max(2, Math.round(frame.height * scale));
    const small = document.createElement("canvas");
    small.width = width;
    small.height = height;
    const ctx = small.getContext("2d", { alpha: false });
    const images = [];
    for (let i = 0; i < frames; i++) {
      const timeMs = Math.min(frame.durationMs, Math.round((i / fps) * 1000));
      paint(wasm, handle, frame, studio, canvas, timeMs, true);
      ctx.drawImage(canvas, 0, 0, width, height);
      images.push(ctx.getImageData(0, 0, width, height).data);
    }
    const blob = encodeGif(images, width, height, fps);
    return { blob, width, height, audio: false, durationMs: frame.durationMs };
  }

  async function encodePng(wasm, handle, frame, studio, canvas) {
    paint(wasm, handle, frame, studio, canvas, frame.durationMs, studio.bg !== "transparent");
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((out) => out ? resolve(out) : reject(new Error("PNG encode failed")), "image/png");
    });
    return { blob, width: canvas.width, height: canvas.height, audio: false, durationMs: frame.durationMs };
  }

  window.drawculaRender = async function (project, options) {
    const studio = normalizeStudio(project);
    if (options.theme) {
      if (!Object.prototype.hasOwnProperty.call(THEME_IDS, options.theme)) throw new Error("unknown theme " + options.theme);
      studio.theme = options.theme;
    }
    if (options.preset) {
      if (options.preset !== "16:9" && options.preset !== "9:16" && options.preset !== "1:1") {
        throw new Error("preset must be 16:9, 9:16, or 1:1");
      }
      studio.aspect = options.preset;
    }
    if (options.audio === "off") {
      studio.keySounds = false;
      studio.music = false;
    } else if (options.audio === "on") {
      if (!studio.keySounds && !studio.music) studio.keySounds = true;
    }
    const wasm = await loadWasm();
    const handle = wasm.drawcula_init();
    const frame = syncStudio(wasm, handle, studio);
    const canvas = document.getElementById("view");
    canvas.width = frame.width;
    canvas.height = frame.height;
    const format = options.format || "mp4";
    let result;
    if (format === "gif") result = await encodeGifFile(wasm, handle, frame, studio, canvas);
    else if (format === "png") result = await encodePng(wasm, handle, frame, studio, canvas);
    else result = await encodeMp4(wasm, handle, frame, studio, canvas, options.audio !== "off");
    const buf = await result.blob.arrayBuffer();
    return {
      bytes: Array.from(new Uint8Array(buf)),
      width: result.width,
      height: result.height,
      audio: result.audio,
      durationMs: result.durationMs,
      format,
    };
  };
})();
