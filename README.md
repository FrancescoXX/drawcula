# Drawcula

![Rust types in, then morphs into Blood](docs/hero.gif)

**Paste code. Get a video.**

## Quick start

1. Open the live demo: https://francescoxx.github.io/drawcula/
2. Paste this into the page:

```python
print("hello")
```

3. Press **Export**. Drawcula downloads an MP4. If the browser cannot export MP4, Studio says so. GIF export and PNG snapshot still work.

A five-minute live demo script is in [docs/DEMO.md](docs/DEMO.md).

That is the whole loop. Space plays or pauses. `?` lists the shortcuts.

## Studio

Studio is the first screen of the live demo. Paste code, pick a language and a theme, then press Play and Export. Click a preset to load a short example.

![Studio opens on paste, language, theme, presets, Play, and Export](docs/studio.png)

Diff, callouts, captions, look, timing, the creator kit, audio, and extra export actions are in labeled sections under the paste box. Open a section when you need it.

Themes: Vampire, Nosferatu, Midnight, Crypt, Candlelight, Parchment, Monokai, GitHub dark, and GitHub light.

Languages: Blood, Rust, JavaScript, TypeScript, Python, Go, C, C++, Java, Kotlin, Swift, Zig, C#, PHP, Ruby, SQL, Bash, HTML, CSS, JSON, YAML, TOML, Markdown, and Dockerfile. Studio guesses the language from the paste. You can override it.

Diff: open **Diff, callout, and caption**, then turn on **Show as diff** for a later step, or paste a unified diff. Studio builds the before and after steps.

Callouts: click a line number, then type a short note. That line stays lit.

Captions: open **Diff, callout, and caption** and type a caption on the step. It sits above the code card.

Creator kit: turn on a title card, an outro card, or the author handle. Speed runs from 0.5x to 2x. Fit length aims the video at 15, 30, or 60 seconds. These stay off until you turn them on, and they travel with the share link.

Templates: open the Examples tab and click a creator format. Before / After refactor, Explain an algorithm in 3 steps, Release notes / changelog, Bug hunt, Rust to Blood, and Tip of the day each load in one click. Tip of the day uses a 9:16 frame and a title card.

Audio: keystroke sounds are on by default for the export. Studio preview starts muted. Press **Sound off** to hear the preview. The ambient bed is optional. MP4 exports carry the soundtrack. GIF exports stay silent.

Copy this project, then open **Export and share** and use **Import JSON**:

```json
{
  "theme": "github-dark",
  "aspect": "16:9",
  "stepSec": 2.5,
  "typeFirst": true,
  "steps": [
    {
      "lang": "rust",
      "title": "main.rs",
      "code": "fn main() {\n    println!(\"hello\");\n}\n"
    }
  ]
}
```

Save the same shape with **Download JSON**. Ready files are in [`examples/`](examples/projects.json).

## Share links

Open **Export and share**, then **Copy share link**. That puts the current animation in the address bar. Opening the link restores the same steps, theme, and options.

This link opens the GitHub dark hello:

https://francescoxx.github.io/drawcula/#s=eyJ0aGVtZSI6ImdpdGh1Yi1kYXJrIiwiYXNwZWN0IjoiMTY6OSIsInN0ZXBTZWMiOjIuNSwidHlwZUZpcnN0Ijp0cnVlLCJnbG93IjpmYWxzZSwiZHJpcCI6ZmFsc2UsImVtYmVycyI6ZmFsc2UsImJnIjoic29saWQiLCJrZXlTb3VuZHMiOmZhbHNlLCJtdXNpYyI6ZmFsc2UsInN0ZXBzIjpbeyJsYW5nIjoicnVzdCIsInRpdGxlIjoibWFpbi5ycyIsImNvZGUiOiJmbiBtYWluKCkge1xuICAgIHByaW50bG4hKFwiaGVsbG9cIik7XG59XG4ifV19

Older links keep working. A link that names Vampire, Crypt, or Parchment still opens those themes.

After an export, the share panel opens a compose page on X, LinkedIn, Bluesky, or Reddit with a short caption and the share link. You post it yourself. **Copy caption** copies the same text. On a phone that supports it, **Share file** opens the system share sheet with the exported file.

Each template also has a static page, so a shared template link can show its own title and description:

- https://francescoxx.github.io/drawcula/templates/before-after.html
- https://francescoxx.github.io/drawcula/templates/algorithm.html
- https://francescoxx.github.io/drawcula/templates/changelog.html
- https://francescoxx.github.io/drawcula/templates/bug-hunt.html
- https://francescoxx.github.io/drawcula/templates/rust-to-blood.html
- https://francescoxx.github.io/drawcula/templates/tip.html

## Embed

Load the player once, then point it at a project file or a share link:

```html
<script type="module" src="https://francescoxx.github.io/drawcula/embed.js"></script>
<drawcula-player src="https://francescoxx.github.io/drawcula/examples/hello.json"></drawcula-player>
```

An iframe works on hosts that only allow frames:

```html
<iframe
  src="https://francescoxx.github.io/drawcula/embed.html#s=eyJ0aGVtZSI6Im5vc2ZlcmF0dSIsImFzcGVjdCI6IjE2OjkiLCJzdGVwU2VjIjoyLjUsInR5cGVGaXJzdCI6dHJ1ZSwiZ2xvdyI6dHJ1ZSwiZHJpcCI6dHJ1ZSwiZW1iZXJzIjpmYWxzZSwia2V5U291bmRzIjpmYWxzZSwibXVzaWMiOmZhbHNlLCJzdGVwcyI6W3sibGFuZyI6ImJsb29kIiwidGl0bGUiOiJoZWxsby5ibG9vZCIsImNvZGUiOiJwdWIgZm4gbWFpbigpIHtcbiAgICBwcmludChcImhlbGxvXCIpXG59XG4ifSx7ImxhbmciOiJweXRob24iLCJ0aXRsZSI6ImhlbGxvLnB5IiwiY29kZSI6InByaW50KFwiaGVsbG9cIilcbiJ9XX0"
  title="Drawcula animation"
  loading="lazy"
  style="width:100%;aspect-ratio:16/9;border:0"></iframe>
```

The docs page has a live embed: https://francescoxx.github.io/drawcula/docs.html

## CLI

Build the renderer, install the CLI dependencies, and render a project file:

```sh
blood build --target wasm32-unknown-unknown --emit cdylib -o web/drawcula.wasm
npm ci
node cli/drawcula.js examples/paste.json -o out.mp4 --preset 16:9 --theme vampire --audio off
```

The same command accepts a share link. The output extension chooses MP4, GIF, or PNG:

```sh
node cli/drawcula.js examples/diff.json -o out.gif --audio off
node cli/drawcula.js examples/callout.json -o out.png
```

`--audio on` follows the project. `--audio off` writes a silent MP4. Chrome or Chromium must be installed, or set `CHROME_PATH`. An example GitHub Action is in [`docs/render.yml`](docs/render.yml).

## Write a scene in Blood

You need the Blood compiler 0.0.26 and `wasm-ld`.

```sh
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh
sh install.sh --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
sh run.sh
```

Then open http://127.0.0.1:8080/ and the Examples tab.

A scene is a function of time. The same `t` always paints the same frame. This is the hello scene in [`examples/01-hello.blood`](examples/01-hello.blood):

```blood
pub fn paint_hello(engine: Engine, mut px: [u8], t: f32) {
    paint_night(mut px)
    let o: f32 = fade_in(t, 0.1, 0.45)
    let y: f32 = lerp(340.0, 318.0, o)
    draw_text_center(engine.fonts, mut px, .Display, "Hello, Drawcula", 640.0, y, 72.0, with_alpha(CREAM, o))
    let sub: f32 = fade_in(t, 0.4, 0.4)
    draw_text_center(engine.fonts, mut px, .Sans, "a frame is a pure function of time", 640.0, 380.0, 26.0, with_alpha(MUTED, sub))
}
```

Change the title string, save the file, and run `sh run.sh` again. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to add a scene.

Blood is pre-alpha. Drawcula is a working demo on top of that.

## Examples

Each project JSON is one feature, and the CLI and the embed player can both read it.

| File | What it shows |
| --- | --- |
| [examples/paste.json](examples/paste.json) | One snippet types itself in |
| [examples/theme.json](examples/theme.json) | GitHub dark theme |
| [examples/diff.json](examples/diff.json) | A bug fix painted as a diff |
| [examples/callout.json](examples/callout.json) | A caption and a line callout |
| [examples/caption.json](examples/caption.json) | A 9:16 frame with a caption |
| [examples/audio.json](examples/audio.json) | Keystroke sounds on the MP4 |
| [examples/languages.json](examples/languages.json) | Blood, TypeScript, Kotlin, and SQL |
| [examples/hello.json](examples/hello.json) | The embed sample |
| [examples/before-after.json](examples/before-after.json) | Before / After refactor |
| [examples/algorithm.json](examples/algorithm.json) | Explain an algorithm in 3 steps |
| [examples/changelog.json](examples/changelog.json) | Release notes / changelog |
| [examples/bug-hunt.json](examples/bug-hunt.json) | Bug hunt with a diff and callouts |
| [examples/rust-to-blood.json](examples/rust-to-blood.json) | Rust to Blood |
| [examples/tip.json](examples/tip.json) | Tip of the day, 9:16 with a title card |

The Examples tab also has short Blood scenes. One click plays the scene. View source shows the file that paints it.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Security reports go through [SECURITY.md](SECURITY.md).

Created by [Francesco Ciulla](https://www.youtube.com/@francescociulla).

## License

MIT. Free for everyone. Copyright 2026 Francesco Ciulla. See [LICENSE](LICENSE).

The vampire logo is the Twemoji graphic for U+1F9DB, copyright Twitter, Inc and other contributors, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source: [jdecked/twemoji](https://github.com/jdecked/twemoji). The SVG is in `assets/twemoji/1f9db.svg`. See [NOTICE](NOTICE).

Glyph atlases are baked from JetBrains Mono and Inter, both under the SIL Open Font License. See [NOTICE](NOTICE).
