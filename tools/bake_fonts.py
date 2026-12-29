#!/usr/bin/env python3
"""Bake grayscale font atlases into Blood source files."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "fonts"
PREVIEW = Path("/tmp/drawcula-font-preview")

FONTS = [
    {
        "name": "mono",
        "path": "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Medium.ttf",
        "size": 36,
        "file": "mono.blood",
    },
    {
        "name": "sans",
        "path": "/usr/share/fonts/truetype/macos/Inter-Regular.ttf",
        "size": 40,
        "file": "sans.blood",
    },
    {
        "name": "display",
        "path": "/usr/share/fonts/truetype/macos/Inter-Bold.ttf",
        "size": 72,
        "file": "display.blood",
    },
]


def bake(spec: dict) -> None:
    font = ImageFont.truetype(spec["path"], spec["size"])
    ascent, descent = font.getmetrics()
    chars = [chr(c) for c in range(32, 127)]
    pad = 2
    glyphs = []
    x = pad
    y = pad
    row_h = 0
    atlas_w = 1024
    for ch in chars:
        left, top, right, bottom = font.getbbox(ch, anchor="ls")
        gw = max(1, right - left)
        gh = max(1, bottom - top)
        adv = float(font.getlength(ch))
        if x + gw + pad > atlas_w:
            x = pad
            y += row_h + pad
            row_h = 0
        glyphs.append(
            {
                "ch": ch,
                "x": x,
                "y": y,
                "w": gw,
                "h": gh,
                "bx": int(left),
                "by": int(top),
                "adv": adv,
            }
        )
        x += gw + pad
        row_h = max(row_h, gh)
    atlas_h = y + row_h + pad
    img = Image.new("L", (atlas_w, atlas_h), 0)
    draw = ImageDraw.Draw(img)
    for g in glyphs:
        draw.text((g["x"] - g["bx"], g["y"] - g["by"]), g["ch"], font=font, fill=255, anchor="ls")
    PREVIEW.mkdir(parents=True, exist_ok=True)
    img.save(PREVIEW / f"{spec['name']}.png")

    hex_data = img.tobytes().hex()
    metric_vals = []
    for g in glyphs:
        metric_vals.extend(
            [g["x"], g["y"], g["w"], g["h"], g["bx"], g["by"], int(round(g["adv"] * 1000.0))]
        )

    lines = [
        f"namespace drawcula.font.{spec['name']}",
        "",
        f"pub const SIZE: f32 = {float(spec['size'])}",
        f"pub const ASCENT: f32 = {float(ascent)}",
        f"pub const DESCENT: f32 = {float(descent)}",
        f"pub const ATLAS_W: u32 = {atlas_w}",
        f"pub const ATLAS_H: u32 = {atlas_h}",
        f"pub const GLYPH_COUNT: u64 = {len(glyphs)}",
        "",
        "/// Packed glyph metrics: x, y, w, h, bearing_x, bearing_y, advance_x1000.",
        f"pub const METRICS: [i32; {len(glyphs) * 7}] = [",
    ]
    row = []
    for v in metric_vals:
        row.append(str(v))
        if len(row) == 14:
            lines.append("    " + ", ".join(row) + ",")
            row = []
    if row:
        lines.append("    " + ", ".join(row) + ",")
    lines.append("]")
    lines.append("")
    lines.append("/// Atlas coverage bytes, hex encoded.")
    lines.append("pub const PIXELS_HEX: str =")
    lines.append(f'    "{hex_data}"')
    lines.append("")

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / spec["file"]).write_text("\n".join(lines) + "\n")
    print(
        f"{spec['name']}: {atlas_w}x{atlas_h} ascent={ascent} descent={descent} bytes={atlas_w * atlas_h}"
    )


def main() -> None:
    for spec in FONTS:
        bake(spec)


if __name__ == "__main__":
    main()
