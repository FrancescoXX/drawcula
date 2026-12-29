// Minimal MP4 muxer for WebCodecs H.264 (`avc` length-prefixed samples).
// Drawcula uses this so an exported video can upload to X, YouTube, and LinkedIn.
(function (root) {
  function u32(n) {
    return Uint8Array.of((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
  }
  function u16(n) {
    return Uint8Array.of((n >>> 8) & 255, n & 255);
  }
  function concat(parts) {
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
  function box(type, payload) {
    const body = payload instanceof Uint8Array ? payload : concat(payload);
    return concat([u32(body.length + 8), new TextEncoder().encode(type), body]);
  }
  function fullBox(type, version, flags, payload) {
    const body = payload instanceof Uint8Array ? payload : concat(payload);
    return box(type, concat([Uint8Array.of(version, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255), body]));
  }

  function descriptor(tag, payload) {
    if (payload.length >= 128) throw new Error("descriptor too large");
    return concat([Uint8Array.of(tag, payload.length), payload]);
  }

  function audioSpecificConfig(description, sampleRate, channels) {
    const desc = description instanceof Uint8Array ? description : new Uint8Array(description || []);
    if (desc.length === 2) return desc;
    if (desc.length > 2 && desc[0] === 0x03) {
      let off = 0;
      while (off < desc.length - 1) {
        const tag = desc[off++];
        let len = 0;
        let b = 0;
        do {
          b = desc[off++];
          len = (len << 7) | (b & 0x7f);
        } while (b & 0x80 && off < desc.length);
        if (tag === 0x03) off += 3;
        else if (tag === 0x04) off += 13;
        else if (tag === 0x05) return desc.subarray(off, off + len);
        else off += len;
      }
    }
    const table = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    let idx = table.indexOf(sampleRate);
    if (idx < 0) idx = 3;
    return Uint8Array.of((2 << 3) | (idx >> 1), ((idx & 1) << 7) | ((channels & 0x0f) << 3));
  }

  function esdsBox(asc, bitrate) {
    const dsi = descriptor(0x05, asc);
    const dcd = descriptor(0x04, concat([
      Uint8Array.of(0x40, 0x15, 0x00, 0x00, 0x00),
      u32(bitrate),
      u32(bitrate),
      dsi,
    ]));
    const es = descriptor(0x03, concat([u16(2), Uint8Array.of(0), dcd, descriptor(0x06, Uint8Array.of(0x02))]));
    return fullBox("esds", 0, 0, es);
  }

  function audioTrack(audio, movieTimescale, movieDuration, sampleOffset) {
    const sampleRate = audio.sampleRate || 48000;
    const channels = audio.channels || 2;
    const samplesPerFrame = audio.samplesPerFrame || 1024;
    const frames = audio.chunks;
    const priming = Math.max(0, audio.priming || 0);
    const mediaSamples = frames.length * samplesPerFrame;
    const presentationSamples = Math.max(1, mediaSamples - priming);
    const trackDuration = Math.round((presentationSamples / sampleRate) * movieTimescale);
    const asc = audioSpecificConfig(audio.description, sampleRate, channels);
    const mp4a = concat([
      new Uint8Array(6),
      u16(1),
      u32(0), u32(0),
      u16(channels),
      u16(16),
      u16(0),
      u16(0),
      u32(sampleRate << 16),
      esdsBox(asc, 128000),
    ]);
    const stsd = fullBox("stsd", 0, 0, concat([u32(1), box("mp4a", mp4a)]));
    const stts = fullBox("stts", 0, 0, concat([u32(1), u32(frames.length), u32(samplesPerFrame)]));
    const stsc = fullBox("stsc", 0, 0, concat([u32(1), u32(1), u32(frames.length), u32(1)]));
    const stszParts = [u32(0), u32(frames.length)];
    for (const frame of frames) stszParts.push(u32(frame.length));
    const stsz = fullBox("stsz", 0, 0, concat(stszParts));
    const stco = fullBox("stco", 0, 0, concat([u32(1), u32(sampleOffset)]));
    const stbl = box("stbl", concat([stsd, stts, stsc, stsz, stco]));
    const dinf = box("dinf", fullBox("dref", 0, 0, concat([u32(1), fullBox("url ", 0, 1, new Uint8Array(0))])));
    const minf = box("minf", concat([
      fullBox("smhd", 0, 0, concat([u16(0), u16(0)])),
      dinf,
      stbl,
    ]));
    const mdhd = fullBox("mdhd", 0, 0, concat([
      u32(0), u32(0), u32(sampleRate), u32(mediaSamples), u16(0x55c4), u16(0),
    ]));
    const hdlr = fullBox("hdlr", 0, 0, concat([
      u32(0), new TextEncoder().encode("soun"), u32(0), u32(0), u32(0),
      new TextEncoder().encode("Drawcula Audio\0"),
    ]));
    const mdia = box("mdia", concat([mdhd, hdlr, minf]));
    const elst = fullBox("elst", 0, 0, concat([
      u32(1),
      u32(Math.min(movieDuration, trackDuration)),
      u32(priming),
      u16(1), u16(0),
    ]));
    const edts = box("edts", elst);
    const tkhd = fullBox("tkhd", 0, 7, concat([
      u32(0), u32(0), u32(2), u32(0), u32(Math.min(movieDuration, trackDuration)),
      u32(0), u32(0),
      u16(0), u16(0), u16(0x0100), u16(0),
      u32(0x00010000), u32(0), u32(0),
      u32(0), u32(0x00010000), u32(0),
      u32(0), u32(0), u32(0x40000000),
      u32(0), u32(0),
    ]));
    return box("trak", concat([tkhd, edts, mdia]));
  }

  function muxMp4(chunks, width, height, fps, description, audio) {
    if (!chunks.length) throw new Error("no H.264 frames");
    if (!description || !description.length) throw new Error("H.264 encoder did not return avcC");
    const timescale = 90000;
    const sampleDelta = Math.round(timescale / fps);
    const desc = description instanceof Uint8Array ? description : new Uint8Array(description);
    const hasAudio = !!(audio && audio.chunks && audio.chunks.length);

    let videoSize = 0;
    for (const chunk of chunks) videoSize += chunk.data.length;
    let audioSize = 0;
    if (hasAudio) for (const frame of audio.chunks) audioSize += frame.length;
    const mdatSize = videoSize + audioSize;
    const ftyp = box("ftyp", concat([
      new TextEncoder().encode("isom"),
      u32(0x200),
      new TextEncoder().encode("isomiso2avc1mp41"),
    ]));
    const mdatHeader = concat([u32(mdatSize + 8), new TextEncoder().encode("mdat")]);
    const sampleOffset = ftyp.length + mdatHeader.length;
    const audioOffset = sampleOffset + videoSize;

    const avcC = box("avcC", desc);
    const visual = concat([
      new Uint8Array(6),
      u16(1),
      u16(0), u16(0),
      u32(0), u32(0), u32(0),
      u16(width), u16(height),
      u32(0x00480000), u32(0x00480000),
      u32(0),
      u16(1),
      new Uint8Array(32),
      u16(0x0018),
      u16(0xffff),
      avcC,
    ]);
    const stsd = fullBox("stsd", 0, 0, concat([u32(1), box("avc1", visual)]));
    const stts = fullBox("stts", 0, 0, concat([u32(1), u32(chunks.length), u32(sampleDelta)]));
    const stsc = fullBox("stsc", 0, 0, concat([u32(1), u32(1), u32(chunks.length), u32(1)]));
    const stszParts = [u32(0), u32(chunks.length)];
    const stssIdx = [];
    for (let i = 0; i < chunks.length; i++) {
      stszParts.push(u32(chunks[i].data.length));
      if (chunks[i].type === "key") stssIdx.push(i + 1);
    }
    const stsz = fullBox("stsz", 0, 0, concat(stszParts));
    const stco = fullBox("stco", 0, 0, concat([u32(1), u32(sampleOffset)]));
    const stss = fullBox("stss", 0, 0, concat([u32(stssIdx.length), ...stssIdx.map(u32)]));
    const stbl = box("stbl", concat([stsd, stts, stsc, stsz, stco, stss]));
    const dinf = box("dinf", fullBox("dref", 0, 0, concat([u32(1), fullBox("url ", 0, 1, new Uint8Array(0))])));
    const minf = box("minf", concat([
      fullBox("vmhd", 0, 1, concat([u16(0), u16(0), u16(0), u16(0)])),
      dinf,
      stbl,
    ]));
    const duration = chunks.length * sampleDelta;
    const mdhd = fullBox("mdhd", 0, 0, concat([
      u32(0), u32(0), u32(timescale), u32(duration), u16(0x55c4), u16(0),
    ]));
    const audioTrak = hasAudio ? audioTrack(audio, timescale, duration, audioOffset) : null;
    const hdlr = fullBox("hdlr", 0, 0, concat([
      u32(0), new TextEncoder().encode("vide"), u32(0), u32(0), u32(0),
      new TextEncoder().encode("Drawcula Video\0"),
    ]));
    const mdia = box("mdia", concat([mdhd, hdlr, minf]));
    const tkhd = fullBox("tkhd", 0, 7, concat([
      u32(0), u32(0), u32(1), u32(0), u32(duration),
      u32(0), u32(0),
      u16(0), u16(0), u16(0), u16(0),
      u32(0x00010000), u32(0), u32(0),
      u32(0), u32(0x00010000), u32(0),
      u32(0), u32(0), u32(0x40000000),
      u32(width << 16), u32(height << 16),
    ]));
    const trak = box("trak", concat([tkhd, mdia]));
    const mvhd = fullBox("mvhd", 0, 0, concat([
      u32(0), u32(0), u32(timescale), u32(duration),
      u32(0x00010000), u16(0x0100), u16(0),
      u32(0), u32(0),
      u32(0x00010000), u32(0), u32(0),
      u32(0), u32(0x00010000), u32(0),
      u32(0), u32(0), u32(0x40000000),
      u32(0), u32(0), u32(0), u32(0), u32(0), u32(0),
      u32(hasAudio ? 3 : 2),
    ]));
    const moov = box("moov", hasAudio ? concat([mvhd, trak, audioTrak]) : concat([mvhd, trak]));
    const mdat = new Uint8Array(mdatSize);
    let o = 0;
    for (const chunk of chunks) {
      mdat.set(chunk.data, o);
      o += chunk.data.length;
    }
    if (hasAudio) {
      for (const frame of audio.chunks) {
        mdat.set(frame, o);
        o += frame.length;
      }
    }
    return new Blob([ftyp, mdatHeader, mdat, moov], { type: "video/mp4" });
  }

  root.muxMp4 = muxMp4;
})(window);
