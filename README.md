# Drawcula

**Live demo:** https://francescoxx.github.io/drawcula/

Open the page and the animation is already playing. Paste code and export an MP4.

Created by [Francesco Ciulla](https://x.com/FrancescoCiull4).

![Studio typing a Rust snippet, then morphing it into Blood](docs/studio.gif)

[![License: MIT](https://img.shields.io/badge/License-MIT-c41e3a.svg)](LICENSE)
[![CI](https://github.com/FrancescoXX/drawcula/actions/workflows/ci.yml/badge.svg)](https://github.com/FrancescoXX/drawcula/actions/workflows/ci.yml)
[![Blood 0.0.26](https://img.shields.io/badge/Blood-0.0.26-1a0c12.svg)](https://blood-lang.org/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-c41e3a.svg)](CONTRIBUTING.md)

**Paste code. Get a video. Written in Blood.**

Drawcula turns code snippets into animated videos. Open Studio, paste a snippet, and the player types it, morphs it into the next snippet, and exports an MP4, WebM, or GIF. No Blood knowledge and no recompile are required for that path.

You can also write a scene in [Blood](https://blood-lang.org/). The compiler turns it into WebAssembly, and the same player previews it.

Blood is pre-alpha. Drawcula is a working demo on top of that, not a finished studio.

## Run it

You need the Blood compiler 0.0.26 and `wasm-ld`.

```sh
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh
sh install.sh --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
sh run.sh
```

Then open http://127.0.0.1:8080/

`run.sh` builds `web/drawcula.wasm` and serves the player. Studio is the first screen. Space plays or pauses. Left and right arrows jump between steps. The slider scrubs. Export writes an MP4, WebM, or GIF in the browser.

## Studio

Studio keeps the Blood renderer and sends your snippets to it as runtime text.

- Steps: paste code, drop a source file, pick a language, set the filename on the card, then add, remove, or reorder steps
- Language is guessed from the filename or the snippet, and you can override it
- Languages: Blood, Rust, JavaScript, TypeScript, Python, Go, C, C++, Java, Kotlin, Swift, Zig, C#, PHP, Ruby, SQL, Bash, HTML, CSS, JSON, YAML, TOML, Markdown, and Dockerfile
- Diff mode paints a step as a diff, with a +/- gutter and red or green line tint. Turn it on for a step, or paste a git diff and Studio builds the before and after steps
- Callouts: click a line number, type a short note, and that line stays lit while the rest of the card dims
- Optional caption above the code card, for a tutorial or a Short
- Line numbers, font size, and a copy share link button
- Themes: Vampire, Nosferatu, Midnight, Crypt, Candlelight, Parchment, Monokai, GitHub dark, and GitHub light, with live thumbnails
- Backgrounds: blood gradient, solid, or transparent for PNG snapshots
- Window chrome: macOS dots, minimal, or none, plus padding and corner radius
- Duration per step, and whether the first snippet types in or appears at once
- 16:9, or 9:16 for Shorts
- Optional glow, blood-drip transitions, and embers
- Presets: Rust to Blood, before/after refactor, Fixing a bug in Rust, bug fix, Hello World in 10 languages, and Hello World in 5 languages
- The setup is saved in the address bar and in local storage, so a link can reopen it
- Export: MP4 (H.264) for X, YouTube, and LinkedIn, WebM as a fallback, and a GIF for READMEs
- One-click social presets: X / LinkedIn 16:9, Shorts / Reels / TikTok 9:16, and Square 1:1, all 1080p MP4
- PNG snapshot and Copy image, plus a share link that reopens the same animation
- Embed snippets for a web component and an iframe, plus Download JSON and Import JSON
- Docs page with embed examples and a live player: https://francescoxx.github.io/drawcula/docs.html
- Optional Made with Drawcula watermark, on by default
- Resolution: 720p or 1080p, in 16:9, 9:16, or 1:1

## Examples

The Examples tab is a gallery. Basics teach one idea each. Showcase scenes are the ones to play on stream. View source shows the Blood file that paints the selected scene.

| Scene | What it teaches |
| --- | --- |
| Hello text | A frame is a function of time |
| Shapes and easing | Rectangles, circles, lines, arrows |
| Typing code | A typewriter reveal, plus the other languages |
| Token morph | Shared tokens glide, the rest fade |
| Camera and spotlight | Zoom into a line, then pull back |
| Groups and arrows | A diagram node moves as one piece |
| Blood to WASM | How a scene becomes a frame |
| Title sequence | The vampire title card |

![Tokens glide from Rust to Blood](docs/token-morph.gif)

![Camera zooms onto one line, then pulls back](docs/camera-zoom.gif)

![How a Blood program becomes a frame](docs/showcase-wasm.png)

![Vampire title sequence](docs/showcase-title.png)

## Write your first scene in 5 minutes

1. Run `sh run.sh` and open the Examples tab.
2. Open `examples/01-hello.blood`. A scene is a function of time. The same `t` always paints the same frame.
3. Change the title string, save the file, and run `sh run.sh` again. Example scenes are compiled into the WebAssembly module.
4. To add a new scene, copy that file, give the paint function a new name, and wire it in `scenes.blood`. [CONTRIBUTING.md](CONTRIBUTING.md) has the checklist.

```blood
pub fn paint_hello(engine: Engine, mut px: [u8], t: f32) {
    paint_night(mut px)
    let o: f32 = fade_in(t, 0.15, 0.7)
    draw_text_center(engine.fonts, mut px, .Display, "Hello, Drawcula", 640.0, 318.0, 72.0, with_alpha(CREAM, o))
}
```

If you only want a video of code, stay in Studio and skip this section.

## What v0.8 does

- A `drawcula` command renders MP4, GIF, or PNG from a project JSON or share link, without opening Studio
- Flags for preset, theme, output path, and audio on or off
- An example GitHub Action in `docs/render.yml` renders a video from a JSON file in a repo

## CLI

Build the renderer once, install the CLI dependencies, and render a project:

```sh
blood build --target wasm32-unknown-unknown --emit cdylib -o web/drawcula.wasm
npm ci
node cli/drawcula.js cli/sample.json -o out.mp4 --preset 16:9 --theme vampire --audio on
```

The same command accepts a share link. The output extension chooses MP4, GIF, or PNG. `--audio off` writes a silent MP4. GIF and PNG stay silent. Chrome or Chromium must be installed, or set `CHROME_PATH`.

## What v0.7 does

- Keystroke sounds synced to the first snippet, with Soft and Typewriter styles
- An optional ambient bed and volume controls
- Studio preview starts muted, with Sound off / Sound on beside Play
- MP4 exports carry the soundtrack. GIF exports stay silent

## What v0.6 does

- Embeddable `<drawcula-player>` web component and an iframe URL
- Studio Embed button, plus Download JSON and Import JSON
- Docs page with embed examples and a live player

## What v0.5 does

- Code themes with live thumbnails, including Vampire, Nosferatu, Midnight, Candlelight, Monokai, and GitHub dark and light
- Background presets, window chrome, padding, and corner radius
- Highlighter and language detection for C, C++, Java, Kotlin, Swift, Zig, C#, PHP, Ruby, SQL, Bash, HTML, CSS, JSON, YAML, TOML, Markdown, and Dockerfile
- Hello World in 10 languages
- Studio type, buttons, labels, and contrast cleaned up for the live demo

![Theme thumbnails in Studio](docs/themes.png)

## What v0.4 does

- Diff mode with a +/- gutter, including paste of a unified git diff
- Callouts from a line-number click, with the chosen line spotlighted
- Optional captions above each code card
- Showcase preset: Fixing a bug in Rust

![A Rust bug fix shown as a diff, with the corrected line called out](docs/diff-callout.gif)

## What v0.3 does

- MP4 export with H.264, plus WebM and GIF, with a progress bar
- 720p and 1080p, in 16:9, 9:16, and 1:1
- One-click social presets, a PNG snapshot, Copy image, and a share link
- Automatic language detection, with a manual override
- Diff mode and callouts in Studio
- Drop a file onto a step, toggle line numbers, change the font size, and copy a share link
- A live demo on GitHub Pages

## What v0.2 does

- Studio playback from pasted snippets, with typing and token morphs
- Code cards with highlighting for Blood, Rust, JavaScript, TypeScript, Python, and Go
- Token morph, with a line morph fallback for very large snippets
- Camera zoom, pan, and line spotlight
- Groups for diagrams
- A browser player: gallery, source panel, play, pause, scrub, and Export
- Export uses WebCodecs (VP8) into a WebM file. If WebCodecs is missing, it falls back to MediaRecorder

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup on WSL, Linux, and macOS, and for how to add a scene or a highlighter language. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Security reports go through [SECURITY.md](SECURITY.md).

## Roadmap

**0.9** — a timeline editor for Studio.

## License

MIT. Free for everyone. Copyright 2026 Francesco Ciulla. See [LICENSE](LICENSE).

The vampire logo is the Twemoji graphic for U+1F9DB, copyright Twitter, Inc and other contributors, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source: [jdecked/twemoji](https://github.com/jdecked/twemoji). The SVG is in `assets/twemoji/1f9db.svg`. See [NOTICE](NOTICE).

Glyph atlases are baked from JetBrains Mono and Inter, both under the SIL Open Font License. See [NOTICE](NOTICE).
