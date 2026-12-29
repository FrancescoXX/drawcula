// Small GIF89a encoder for README clips. Palette is a median-cut of sampled pixels.
(function (root) {
  function medianCut(pixels, maxColors) {
    let boxes = [pixels];
    while (boxes.length < maxColors) {
      let best = -1;
      let bestRange = -1;
      let bestChan = 0;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (box.length < 2) continue;
        for (let c = 0; c < 3; c++) {
          let lo = 255;
          let hi = 0;
          for (const p of box) {
            if (p[c] < lo) lo = p[c];
            if (p[c] > hi) hi = p[c];
          }
          const range = hi - lo;
          if (range > bestRange) {
            bestRange = range;
            best = i;
            bestChan = c;
          }
        }
      }
      if (best < 0 || bestRange <= 0) break;
      const box = boxes[best];
      box.sort((a, b) => a[bestChan] - b[bestChan]);
      const mid = box.length >> 1;
      boxes.splice(best, 1, box.slice(0, mid), box.slice(mid));
    }
    return boxes.map((box) => {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const p of box) {
        r += p[0];
        g += p[1];
        b += p[2];
      }
      const n = Math.max(1, box.length);
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    });
  }

  function nearest(palette, r, g, b) {
    let best = 0;
    let bestD = 1e9;
    for (let i = 0; i < palette.length; i++) {
      const dr = palette[i][0] - r;
      const dg = palette[i][1] - g;
      const db = palette[i][2] - b;
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function lzw(indices, minCode) {
    const clear = 1 << minCode;
    const end = clear + 1;
    let codeSize = minCode + 1;
    let next = end + 1;
    const dict = new Map();
    const out = [];
    let buf = 0;
    let bits = 0;
    function write(code) {
      buf |= code << bits;
      bits += codeSize;
      while (bits >= 8) {
        out.push(buf & 255);
        buf >>= 8;
        bits -= 8;
      }
    }
    write(clear);
    let w = String(indices[0]);
    for (let i = 1; i < indices.length; i++) {
      const k = String(indices[i]);
      const wk = w + "," + k;
      if (dict.has(wk)) {
        w = wk;
      } else {
        write(w.indexOf(",") < 0 ? Number(w) : dict.get(w));
        if (next < 4096) {
          dict.set(wk, next++);
          if (next === (1 << codeSize) + 1 && codeSize < 12) codeSize++;
        } else {
          write(clear);
          dict.clear();
          codeSize = minCode + 1;
          next = end + 1;
        }
        w = k;
      }
    }
    write(w.indexOf(",") < 0 ? Number(w) : dict.get(w));
    write(end);
    if (bits > 0) out.push(buf & 255);
    return out;
  }

  function encodeGif(frames, width, height, fps) {
    if (!frames.length) throw new Error("no GIF frames");
    const samples = [];
    const step = Math.max(1, Math.floor((width * height) / 4000));
    for (const frame of frames) {
      for (let i = 0; i < width * height; i += step) {
        const o = i * 4;
        samples.push([frame[o], frame[o + 1], frame[o + 2]]);
      }
    }
    let palette = medianCut(samples, 256);
    while (palette.length < 2) palette.push([0, 0, 0]);
    let tableBits = 1;
    while ((1 << tableBits) < palette.length) tableBits++;
    const tableSize = 1 << tableBits;
    while (palette.length < tableSize) palette.push([0, 0, 0]);

    const bytes = [];
    function pushStr(s) { for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); }
    function push16(n) { bytes.push(n & 255, (n >> 8) & 255); }
    pushStr("GIF89a");
    push16(width);
    push16(height);
    bytes.push(0x80 | ((tableBits - 1) & 7), 0, 0);
    for (const c of palette) bytes.push(c[0], c[1], c[2]);
    bytes.push(0x21, 0xff, 0x0b);
    pushStr("NETSCAPE2.0");
    bytes.push(3, 1, 0, 0, 0);
    const delay = Math.max(2, Math.round(100 / fps));
    const minCode = Math.max(2, tableBits);
    for (const frame of frames) {
      const indices = new Uint8Array(width * height);
      for (let i = 0, p = 0; i < indices.length; i++, p += 4) {
        indices[i] = nearest(palette, frame[p], frame[p + 1], frame[p + 2]);
      }
      bytes.push(0x21, 0xf9, 4, 0, delay & 255, (delay >> 8) & 255, 0, 0);
      bytes.push(0x2c, 0, 0, 0, 0);
      push16(width);
      push16(height);
      bytes.push(0);
      bytes.push(minCode);
      const packed = lzw(indices, minCode);
      for (let i = 0; i < packed.length; ) {
        const n = Math.min(255, packed.length - i);
        bytes.push(n);
        for (let k = 0; k < n; k++) bytes.push(packed[i + k]);
        i += n;
      }
      bytes.push(0);
    }
    bytes.push(0x3b);
    return new Blob([Uint8Array.from(bytes)], { type: "image/gif" });
  }

  root.encodeGif = encodeGif;
})(window);
