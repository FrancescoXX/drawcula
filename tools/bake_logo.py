#!/usr/bin/env python3
"""Rasterize the vendored Twemoji vampire and emit Blood, README, and favicon assets."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SVG = ROOT / "assets" / "twemoji" / "1f9db.svg"
SIZE = 160


def raster(size: int, dest: Path) -> Image.Image:
    import subprocess

    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.check_call(
        ["rsvg-convert", "-w", str(size), "-h", str(size), str(SVG), "-o", str(dest)]
    )
    return Image.open(dest).convert("RGBA")


def main() -> None:
    logo = raster(SIZE, Path("/tmp/drawcula-vampire-160.png"))
    pixels = logo.tobytes()
    hex_pixels = pixels.hex()
    out = ROOT / "logo.blood"
    out.write_text(
        "namespace drawcula\n\n"
        f"pub const LOGO_SIZE: u32 = {SIZE}\n\n"
        "/// Twemoji U+1F9DB, rasterized RGBA.\n"
        f'pub const PIXELS_HEX: str = "{hex_pixels}"\n'
    )
    raster(256, ROOT / "docs" / "vampire.png")
    raster(64, ROOT / "web" / "favicon.png")
    (ROOT / "web" / "favicon.svg").write_text(SVG.read_text())
    print(f"wrote {out} ({len(pixels)} bytes)")


if __name__ == "__main__":
    main()
