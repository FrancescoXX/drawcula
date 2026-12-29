# Drawcula

![Drawcula vampire logo](docs/vampire.png)

![Rust snippet typing in, then morphing into Blood](docs/hero.gif)

Animated technical videos, written in [Blood](https://blood-lang.org/).

Drawcula is a small library for code walkthroughs, diagrams, and explainers. You write a scene in Blood. The compiler turns it into WebAssembly. A browser player previews it, scrubs it, and exports a video. The name is Draw + Dracula.

Blood is pre-alpha. Drawcula v0.1 is a working demo on top of that, not a finished studio.

## Run it

You need the Blood compiler and `wasm-ld`.

```sh
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh && sh install.sh
export PATH="$HOME/.blood/bin:$PATH"
sh run.sh
```

Then open http://127.0.0.1:8080/

`run.sh` builds `web/drawcula.wasm` and serves the player. Space plays or pauses. The slider scrubs. Export writes a WebM in the browser.

## A scene

A frame is a pure function of time. The player asks for pixels at `t`, and the same `t` always paints the same picture.

```blood
pub fn paint_intro(engine: Engine, mut px: [u8], t: f32) {
    paint_night(mut px)
    let title_o: f32 = fade_in(t, 0.7, 0.7)
    draw_text_center(engine.fonts, mut px, .Display, "Drawcula", 640.0, 228.0, 92.0, with_alpha(CREAM, title_o))
    let style: CodeStyle = code_style(250.0, 332.0, 780.0, 268.0)
    let reveal: f32 = span(t, 2.8, 5.4, .Linear)
    draw_code(engine.fonts, mut px, style, "intro.blood", "blood", INTRO_CODE, reveal, t, true)
}
```

The three demos live in `scenes.blood`:

- **intro** — the Drawcula title, the vampire logo, and a code card that types itself in
- **morph** — a Rust function that types in, then morphs into the equivalent Blood function
- **diagram** — boxes, arrows, and a note, keyed on a timeline

## What v0.1 does

- Code blocks with syntax highlighting for Blood and Rust, a typewriter reveal, and a line morph: lines that stay move, removed lines fade out, new lines fade in
- Text, rectangles, circles, lines, and arrows
- Keyframed position, opacity, scale, and color, with easing
- A browser player: play, pause, scrub, and Export
- Export uses WebCodecs (VP8) into a WebM file. If WebCodecs is missing, it falls back to MediaRecorder

## Roadmap

**0.2** — more languages in the highlighter, a camera, and groups so a diagram can move as one piece.

**0.3** — audio cues, a CLI that renders frames without the player, and scene templates for talks and READMEs.

## License

MIT. Free for everyone. See [LICENSE](LICENSE).

The vampire logo is the Twemoji graphic for U+1F9DB, copyright Twitter, Inc and other contributors, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source: [jdecked/twemoji](https://github.com/jdecked/twemoji). The SVG is in `assets/twemoji/1f9db.svg`; the intro frame uses a raster of that file.

Glyph atlases are baked from JetBrains Mono and Inter, both under the SIL Open Font License. See [NOTICE](NOTICE).
