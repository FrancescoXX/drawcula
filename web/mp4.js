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

  function muxMp4(chunks, width, height, fps, description) {
    if (!chunks.length) throw new Error("no H.264 frames");
    if (!description || !description.length) throw new Error("H.264 encoder did not return avcC");
    const timescale = 90000;
    const sampleDelta = Math.round(timescale / fps);
    const desc = description instanceof Uint8Array ? description : new Uint8Array(description);

    let mdatSize = 0;
    for (const chunk of chunks) mdatSize += chunk.data.length;
    const ftyp = box("ftyp", concat([
      new TextEncoder().encode("isom"),
      u32(0x200),
      new TextEncoder().encode("isomiso2avc1mp41"),
    ]));
    const mdatHeader = concat([u32(mdatSize + 8), new TextEncoder().encode("mdat")]);
    const sampleOffset = ftyp.length + mdatHeader.length;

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
      u32(2),
    ]));
    const moov = box("moov", concat([mvhd, trak]));
    const mdat = new Uint8Array(mdatSize);
    let o = 0;
    for (const chunk of chunks) {
      mdat.set(chunk.data, o);
      o += chunk.data.length;
    }
    return new Blob([ftyp, mdatHeader, mdat, moov], { type: "video/mp4" });
  }

  root.muxMp4 = muxMp4;
})(window);
