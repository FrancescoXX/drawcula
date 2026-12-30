// Generated keystroke clicks and a soft ambient bed for Studio.
// Sounds are synthesized in the browser. Nothing is sampled from a recording.
(function (root) {
  const SAMPLE_RATE = 48000;

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function audioFields(studio) {
    const src = studio || {};
    return {
      keySounds: src.keySounds !== false,
      keyStyle: src.keyStyle === "typewriter" ? "typewriter" : "soft",
      keyVolume: clamp(Number.isFinite(Number(src.keyVolume)) ? Number(src.keyVolume) : 42, 0, 100),
      music: src.music === true,
      musicVolume: clamp(Number.isFinite(Number(src.musicVolume)) ? Number(src.musicVolume) : 22, 0, 100),
    };
  }

  function wantsAudio(studio) {
    const a = audioFields(studio);
    return (a.keySounds && a.keyVolume > 0) || (a.music && a.musicVolume > 0);
  }

  function codeBytes(code) {
    return new TextEncoder().encode(String(code || ""));
  }

  // First step types over the first 62% of the step, matching the renderer.
  function keyTimes(studio) {
    const a = audioFields(studio);
    if (!a.keySounds || !studio || !studio.typeFirst || !studio.steps || !studio.steps.length) return [];
    const bytes = codeBytes(studio.steps[0].code);
    const total = bytes.length;
    if (!total) return [];
    const speedRaw = Number(studio.speed);
    const speed = Number.isFinite(speedRaw) ? Math.min(2, Math.max(0.5, speedRaw)) : 1;
    const introMs = studio.intro === true ? 2500 : 0;
    const stepMs = Math.max(1, Math.round(Number(studio.stepSec) * 1000) || 4500);
    const windowMs = stepMs * 0.62;
    const minGap = a.keyStyle === "typewriter" ? 70 : 55;
    const events = [];
    let last = -1e9;
    for (let i = 1; i <= total; i++) {
      const t = (i / total) * windowMs;
      const ch = bytes[i - 1];
      const mark = ch === 10 || ch === 13 || ch === 32;
      if (!mark && t - last < minGap && i !== total) continue;
      events.push({ t: (introMs + t) / speed, kind: ch === 10 || ch === 13 ? "enter" : ch === 32 ? "space" : "key" });
      last = t;
    }
    return events;
  }

  function lcg(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function clickSample(style, kind, t) {
    const typewriter = style === "typewriter";
    const env = Math.exp(-t * (typewriter ? 78 : 120));
    const noiseAmt = typewriter ? 0.42 : 0.22;
    const toneHz = kind === "enter" ? 220 : kind === "space" ? (typewriter ? 640 : 420) : (typewriter ? 1680 : 880);
    const tone = Math.sin(2 * Math.PI * toneHz * t) * (typewriter ? 0.28 : 0.22);
    return { env, noiseAmt, tone };
  }

  function writeClick(left, right, start, style, kind, gain, rand) {
    const dur = style === "typewriter" ? 0.048 : 0.034;
    const n = Math.floor(SAMPLE_RATE * dur);
    for (let i = 0; i < n; i++) {
      const idx = start + i;
      if (idx < 0 || idx >= left.length) continue;
      const t = i / SAMPLE_RATE;
      const shape = clickSample(style, kind, t);
      const noise = (rand() * 2 - 1) * shape.noiseAmt;
      const sample = (noise + shape.tone) * shape.env * gain;
      left[idx] += sample;
      right[idx] += sample * 0.92;
    }
  }

  function writeAmbient(left, right, musicGain) {
    const fade = Math.floor(SAMPLE_RATE * 0.45);
    const n = left.length;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      let edge = 1;
      if (i < fade) edge = i / fade;
      else if (i > n - fade) edge = Math.max(0, (n - i) / fade);
      const trem = 0.82 + 0.18 * Math.sin(2 * Math.PI * 0.07 * t);
      const a = Math.sin(2 * Math.PI * 110 * t);
      const b = Math.sin(2 * Math.PI * 164.81 * t + 0.4);
      const c = Math.sin(2 * Math.PI * 220.4 * t);
      const sample = (a * 0.045 + b * 0.03 + c * 0.012) * trem * edge * musicGain;
      left[i] += sample;
      right[i] += sample * 0.96;
    }
  }

  function renderPcm(studio, durationMs) {
    const a = audioFields(studio);
    const frames = Math.max(1, Math.round((Math.max(1, durationMs) / 1000) * SAMPLE_RATE));
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    if (a.music && a.musicVolume > 0) writeAmbient(left, right, a.musicVolume / 100);
    if (a.keySounds && a.keyVolume > 0) {
      const rand = lcg(0x51f15e);
      const gain = (a.keyVolume / 100) * 0.55;
      for (const ev of keyTimes(studio)) {
        const start = Math.round((ev.t / 1000) * SAMPLE_RATE);
        writeClick(left, right, start, a.keyStyle, ev.kind, gain, rand);
      }
    }
    for (let i = 0; i < frames; i++) {
      left[i] = Math.max(-1, Math.min(1, left[i]));
      right[i] = Math.max(-1, Math.min(1, right[i]));
    }
    return { left, right, sampleRate: SAMPLE_RATE, frames };
  }

  function ascBytes(sampleRate, channels) {
    const table = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    let idx = table.indexOf(sampleRate);
    if (idx < 0) idx = 3;
    const aot = 2;
    return Uint8Array.of((aot << 3) | (idx >> 1), ((idx & 1) << 7) | ((channels & 0x0f) << 3));
  }

  function splitAdts(bytes) {
    const frames = [];
    let i = 0;
    while (i + 7 <= bytes.length) {
      if (bytes[i] !== 0xff || (bytes[i + 1] & 0xf0) !== 0xf0) {
        throw new Error("AAC encoder returned a bad ADTS frame");
      }
      const len = ((bytes[i + 3] & 3) << 11) | (bytes[i + 4] << 3) | (bytes[i + 5] >> 5);
      if (len < 7 || i + len > bytes.length) throw new Error("AAC encoder returned a truncated frame");
      const header = (bytes[i + 1] & 1) ? 7 : 9;
      frames.push(bytes.subarray(i + header, i + len));
      i += len;
    }
    if (!frames.length) throw new Error("AAC encoder produced no frames");
    return frames;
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

  async function encodeWithWebCodecs(pcm) {
    const chunks = [];
    let description = null;
    let encoderError = null;
    const encoder = new AudioEncoder({
      output: (chunk, meta) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        chunks.push(data);
        const desc = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (desc && !description) description = desc instanceof Uint8Array ? desc : new Uint8Array(desc);
      },
      error: (err) => { encoderError = err; },
    });
    encoder.configure({
      codec: "mp4a.40.2",
      sampleRate: pcm.sampleRate,
      numberOfChannels: 2,
      bitrate: 128000,
    });
    const step = 1024;
    for (let offset = 0; offset < pcm.frames; offset += step) {
      if (encoderError) throw encoderError;
      const count = Math.min(step, pcm.frames - offset);
      const data = new Float32Array(count * 2);
      data.set(pcm.left.subarray(offset, offset + count), 0);
      data.set(pcm.right.subarray(offset, offset + count), count);
      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate: pcm.sampleRate,
        numberOfFrames: count,
        numberOfChannels: 2,
        timestamp: Math.round((offset / pcm.sampleRate) * 1e6),
        data,
      });
      encoder.encode(audioData);
      audioData.close();
    }
    await encoder.flush();
    encoder.close();
    if (encoderError) throw encoderError;
    if (!chunks.length) throw new Error("AAC encoder produced no frames");
    return {
      chunks,
      description: description && description.length >= 2 ? description : ascBytes(pcm.sampleRate, 2),
      sampleRate: pcm.sampleRate,
      channels: 2,
      samplesPerFrame: 1024,
      priming: 0,
      frameCount: chunks.length,
    };
  }

  async function encodeWithWasm(pcm) {
    const mod = await import("./vendor/encode-aac/aac-encode.js");
    const encoder = await mod.default({ sampleRate: pcm.sampleRate, channels: 2, bitrate: 128 });
    const priming = Number(encoder.priming) || 0;
    const parts = [];
    const step = 4096;
    for (let offset = 0; offset < pcm.frames; offset += step) {
      const count = Math.min(step, pcm.frames - offset);
      parts.push(encoder.encode([
        pcm.left.subarray(offset, offset + count),
        pcm.right.subarray(offset, offset + count),
      ]));
    }
    parts.push(await encoder.flush());
    const frames = splitAdts(concatBytes(parts));
    return {
      chunks: frames,
      description: ascBytes(pcm.sampleRate, 2),
      sampleRate: pcm.sampleRate,
      channels: 2,
      samplesPerFrame: encoder.frameLength || 1024,
      priming,
      frameCount: frames.length,
    };
  }

  async function encodeAac(pcm) {
    if (typeof AudioEncoder !== "undefined") {
      try {
        const support = await AudioEncoder.isConfigSupported({
          codec: "mp4a.40.2",
          sampleRate: pcm.sampleRate,
          numberOfChannels: 2,
          bitrate: 128000,
        });
        if (support.supported) return await encodeWithWebCodecs(pcm);
      } catch (err) {
        console.warn("WebCodecs AAC unavailable, using the bundled encoder", err);
      }
    }
    return encodeWithWasm(pcm);
  }

  async function soundtrackForExport(studio, durationMs) {
    if (!wantsAudio(studio)) return null;
    const pcm = renderPcm(studio, durationMs);
    return encodeAac(pcm);
  }

  const preview = {
    ctx: null,
    nodes: [],
    muted: true,
  };

  function stopPreview() {
    for (const node of preview.nodes) {
      try { node.stop(); } catch (err) { /* already stopped */ }
    }
    preview.nodes = [];
  }

  function ensureContext() {
    try {
      const Ctor = root.AudioContext || root.webkitAudioContext;
      if (!Ctor) return null;
      if (!preview.ctx) preview.ctx = new Ctor({ sampleRate: SAMPLE_RATE });
      if (preview.ctx.state === "suspended") {
        const pending = preview.ctx.resume();
        if (pending && typeof pending.catch === "function") pending.catch(() => {});
      }
      return preview.ctx;
    } catch (err) {
      return null;
    }
  }

  function clickBuffer(ctx, style, kind) {
    const dur = style === "typewriter" ? 0.048 : 0.034;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    const rand = lcg(kind === "enter" ? 9 : kind === "space" ? 5 : 3);
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      const shape = clickSample(style, kind, t);
      data[i] = ((rand() * 2 - 1) * shape.noiseAmt + shape.tone) * shape.env;
    }
    return buf;
  }

  function startPreview(studio, timeMs, durationMs) {
    stopPreview();
    if (preview.muted || !wantsAudio(studio)) return false;
    const ctx = ensureContext();
    if (!ctx) return false;
    try {
      const a = audioFields(studio);
      const now = ctx.currentTime + 0.02;
      if (a.music && a.musicVolume > 0) {
        const gain = ctx.createGain();
        gain.gain.value = (a.musicVolume / 100) * 0.08;
        gain.connect(ctx.destination);
        const freqs = [110, 164.81, 220.4];
        for (const hz of freqs) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.value = hz;
          osc.connect(gain);
          osc.start(now);
          osc.stop(now + Math.max(0.05, (durationMs - timeMs) / 1000));
          preview.nodes.push(osc);
        }
      }
      if (a.keySounds && a.keyVolume > 0) {
        const gain = ctx.createGain();
        gain.gain.value = (a.keyVolume / 100) * 0.55;
        gain.connect(ctx.destination);
        const buffers = {
          key: clickBuffer(ctx, a.keyStyle, "key"),
          space: clickBuffer(ctx, a.keyStyle, "space"),
          enter: clickBuffer(ctx, a.keyStyle, "enter"),
        };
        for (const ev of keyTimes(studio)) {
          if (ev.t + 20 < timeMs) continue;
          const src = ctx.createBufferSource();
          src.buffer = buffers[ev.kind] || buffers.key;
          src.connect(gain);
          src.start(now + Math.max(0, (ev.t - timeMs) / 1000));
          preview.nodes.push(src);
        }
      }
      return true;
    } catch (err) {
      stopPreview();
      return false;
    }
  }

  function setMuted(muted) {
    preview.muted = !!muted;
    if (preview.muted) stopPreview();
  }

  root.DrawculaAudio = {
    audioFields,
    wantsAudio,
    keyTimes,
    renderPcm,
    soundtrackForExport,
    startPreview,
    stopPreview,
    setMuted,
    isMuted: () => preview.muted,
  };
})(window);
