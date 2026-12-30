# Five-minute live demo

A short script for Francesco. Every click below uses a preset or paste that already works in Studio.

Open the live demo: https://francescoxx.github.io/drawcula/

Use Chrome or Firefox for the MP4 export. If the browser cannot export MP4, Studio says so and GIF export still works.

## Before you start

1. Open the live demo in a fresh tab.
2. Leave the window at a normal desktop size. On a phone, paste the code first, then Play and Export sit under the preview.
3. Keep the format on **MP4** and the resolution on **720p**. 720p finishes faster on stage.
4. Studio opens muted. Press **Sound off** only when you want the room to hear the typing.

Studio starts on the Rust to <span style="color:#ff6b7d">Blood</span> pair:

- `longer.rs`
- `longer.blood`

That pair is the hero moment. You can play it immediately.

## 0:00 — Open and play

1. Say: paste code, get a video.
2. Press **Play**.
3. Let `longer.rs` type in, then morph into `longer.blood`.
4. Point at the callout on line 2: **Compare the lengths**.

Theme stays **Vampire**. That is the default.

## 0:45 — Paste a first snippet

1. Click the code box on the first step, select all, and paste:

```python
print("hello")
```

2. Studio names the file `snippet.py` and guesses Python.
3. Press **Play**.
4. Open **Export and share**, then press **PNG snapshot** if you want a still of the current frame.

The same one-liner is in `examples/paste.json`. **Import JSON** loads that file if paste is awkward on the day.

## 1:30 — Rust to Blood

1. Reload the live demo, or paste the two snippets yourself.
2. First step, language **Rust**, title `longer.rs`:

```rust
fn longer<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() >= y.len() { x } else { y }
}
```

3. Second step, language **Blood**, title `longer.blood`:

```blood
fn longer(x: str, y: str) -> view str {
    if x.len() >= y.len() { x } else { y }
}
```

4. Press **Play**.
5. Say what changed: lifetimes drop away, and the return type becomes `view str`.

This is the same pair as the default Studio project and `examples/hero.json`.

## 2:30 — Theme, callout, diff

1. Click the preset **GitHub dark theme**. Press **Play**. One Rust `main` types in on a solid GitHub dark background.
2. Click the preset **Callout and caption**. The caption sits above the card. Line 2 stays lit with **Last valid index**.
3. Click a different line number. **Diff, callout, and caption** opens. Type a short note, and press **Play** again.
4. Click the preset **Diff a bug fix**. The second step paints as a diff: `len(items)` becomes `len(items) - 1`.

Those three presets match `examples/theme.json`, `examples/callout.json`, and `examples/diff.json`.

## 3:30 — Sound

1. Click the preset **Keystroke sounds**.
2. Press **Play**, then **Sound off**. The button becomes **Sound on**, and the soft clicks follow the typing.
3. Press the button again to mute before the export, unless the room should hear the preview.

`examples/audio.json` is the same project.

## 4:00 — Export

1. Leave **MP4** selected.
2. Press **Export**.
3. Open the downloaded `drawcula-studio.mp4`.

If you need a README clip, choose **GIF** and export again. GIF stays silent.

On a browser that cannot export MP4, Studio shows: this browser cannot export MP4, and GIF export plus PNG snapshot still work. Switch to GIF, or continue in Chrome or Firefox.

## 4:30 — Share and embed

1. Open **Export and share**, then press **Copy share link**.
2. Open that link in a new tab. The same steps, theme, and options come back.
3. Press **Embed**. Copy the iframe snippet if the host only allows frames. Copy the web component snippet for a docs page.

Older share links still open. A link that names Vampire, Crypt, or Parchment still loads those themes.

## If the clock is short

Play the default Rust to <span style="color:#ff6b7d">Blood</span> project, export the MP4, and copy the share link. That is the whole product in under two minutes.
