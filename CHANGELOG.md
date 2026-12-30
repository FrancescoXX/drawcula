# Changelog

## 0.14.0

- Studio opens on paste, language, theme, presets, Play, and Export.
- Diff, callouts, captions, look, timing, creator kit, audio, and extra export actions sit in labeled sections that stay closed until you open them.
- Every earlier control is still there, and the keyboard can reach each section.
- Share links keep the same animation. The share panel still appears after an export.

## 0.13.0

- After an export, Studio shows a share panel. X, LinkedIn, Bluesky, and Reddit open a compose page with a short caption and the share link. You post it yourself.
- Copy caption copies a short line with the language, what the snippet shows, and the share link. #buildinpublic stays off until you turn it on.
- On a phone that supports it, Share file opens the system share sheet with the exported file.
- Templates gallery: Before / After refactor, Explain an algorithm in 3 steps, Release notes / changelog, Bug hunt, Rust to Blood, and Tip of the day.
- Each template has a static page with its own title and description. The share preview card stays the existing Drawcula image.
- Share links without a template stay the same. The share panel stays hidden until an export finishes.

## 0.12.0

- Optional title card, outro card, and author handle. They stay off until you turn them on.
- Card styles: Title, Rule, and Mark. The outro can say Follow and a repo URL.
- Speed from 0.5x to 2x, a total duration readout, and Fit length for 15, 30, or 60 seconds.
- Share links, project JSON, the CLI, and the embed player keep these settings. Old links look the same.
- Existing scenes are unchanged.

## 0.11.0

- Studio checks whether the browser can export MP4 or WebM before it starts. If the format is unavailable, it says so and keeps GIF export and PNG snapshot available.
- Preview sound stays quiet when the browser cannot start an audio device. The animation still plays.
- CI runs a Playwright smoke test in Chromium and Firefox: load, Play, theme, PNG snapshot, share link, and embed.
- `docs/DEMO.md` is a five-minute live demo script.
- Existing share links keep working.

## 0.10.0

- Studio preview paints in a Worker, so the page stays responsive while the animation plays.
- The main thread loads the renderer when an export, a transparent PNG, or a browser without Workers needs it.
- Preview frames pause when the tab is hidden or the canvas is off screen.
- The preview paints the first frame, then starts when you press Play or use the page.
- Existing share links keep working.

## 0.9.0

- Studio starts with a clearer loading state, keyboard shortcuts, and a shortcuts sheet.
- Space plays or pauses. Arrow keys scrub. Shift plus an arrow jumps a step. Ctrl+Enter or Cmd+Enter exports.
- Fonts load as WOFF2. The MP4, GIF, and audio tools load when an export or the sound button needs them.
- The Examples tab lists short project files. One click opens a project in Studio.
- Ready project JSON files in `examples/` work with the CLI and the embed player.
- README starts with a 30-second quick start, then Studio, share links, embed, CLI, and Blood scenes.
- Existing share links keep working.

## 0.8.0

- Headless `drawcula` command renders MP4, GIF, or PNG from a project JSON or share link.
- Flags for preset, theme, output path, and audio on or off.
- Example GitHub Action in `docs/render.yml` renders a video from a JSON file in a repo.
- CI renders a tiny sample and checks it with ffprobe.

## 0.7.0

- Optional keystroke sounds follow the first snippet as it types. Soft and Typewriter styles, plus a volume control.
- Optional ambient bed, generated in the browser, with its own volume.
- Studio preview starts muted. Sound off / Sound on sits next to Play.
- MP4 exports include an AAC track when keystrokes or the ambient bed are on. GIF exports stay silent.
- Share links without audio fields still open. Missing fields use the Studio defaults.
- The embed page now declares the Drawcula icon, so the browser does not ask the site root for a missing favicon.

## 0.6.0

- Embeddable `drawcula-player` web component that lazy-loads the renderer, plays when visible, and respects reduced motion.
- Iframe embed URL for hosts that only allow frames.
- Studio Embed button with copy-paste snippets, plus Download JSON and Import JSON.
- Docs page with embed examples and a live player.
- Existing share links keep working.

## 0.5.0

- Theme picker with live thumbnails: Vampire, Nosferatu, Midnight, Crypt, Candlelight, Parchment, Monokai, GitHub dark, and GitHub light.
- Background presets for blood gradients, solid color, and transparent PNG snapshots.
- Window chrome options for macOS dots, minimal, and none, plus padding and corner radius.
- Highlighter and detector support for C, C++, Java, Kotlin, Swift, Zig, C#, PHP, Ruby, SQL, Bash, HTML, CSS, JSON, YAML, TOML, Markdown, and Dockerfile.
- Hello World in 10 languages preset.
- Studio typography, button hierarchy, labels, and contrast updated for the live demo.
- Existing share links keep Vampire, Crypt, Parchment, and the original languages.

## 0.4.0

- Diff mode shows a +/- gutter and red or green line tint. A step can be marked as a diff, or a pasted git diff becomes a before and after animation.
- Click a line number in Studio to attach a callout. The chosen line stays lit and the rest of the card dims.
- Each step can show an optional caption above the code card.
- Showcase preset: Fixing a bug in Rust.

## 0.3.0

- Export MP4 (H.264) for X, YouTube, and LinkedIn, with WebM kept as a fallback and a progress bar.
- GIF export for READMEs, with a frame-rate option.
- 720p and 1080p, in 16:9 and 9:16.
- Studio guesses the language when you paste or drop a file. You can still pick one.
- Diff mode colors removed and added lines and animates the change.
- Callouts: a bubble and arrow on a line or token.
- Drop a source file onto a step, toggle line numbers, change the font size, and copy a share link.
- GitHub Pages workflow builds the player and deploys `web/`.
- Social export presets, PNG snapshot, copy image, and a Made with Drawcula watermark.
- Square 1:1 frames, window chrome styles, and padding around the code card.
- The page opens on a ready animation. Pasting code starts a new video with the language guessed from the snippet.
- Footer credit: Created by Francesco Ciulla.

## 0.2.0

- Studio: paste snippets in the browser and play typing plus token morphs with no recompile.
- Token-level morph, with the line morph kept as a fallback.
- Camera zoom, pan, and line spotlight.
- Groups that move and fade together.
- Highlighter support for Blood, Rust, JavaScript, TypeScript, Python, and Go.
- Example gallery with a source panel, plus Studio presets.
- Optional token glow, blood-drip transitions, and ember backgrounds.
- Player links to the GitHub repository.

## 0.1.0

- First working demo: Blood scenes compiled to WebAssembly, a browser player, and WebM export.
- Vampire logo from Twemoji.
