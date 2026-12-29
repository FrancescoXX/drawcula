# Contributing to Drawcula

Drawcula is a small open source project. Blood is pre-alpha, and Drawcula is a working demo on top of it. Bug reports, example scenes, and highlighter fixes are all useful.

By contributing, you agree that your work is licensed under the MIT License.

## Setup

You need Git, the Blood compiler 0.0.26, and `wasm-ld` from `lld`.

### Linux or WSL Ubuntu

```sh
sudo apt-get update
sudo apt-get install -y lld clang curl
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh
sh install.sh --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood --version
```

### macOS

Install Blood with the same installer, and install `lld` with Homebrew if `wasm-ld` is missing:

```sh
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh
sh install.sh --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
brew install llvm lld
```

Then clone the repository and run:

```sh
git clone https://github.com/FrancescoXX/drawcula.git
cd drawcula
sh run.sh
```

Open http://127.0.0.1:8080/

`run.sh` builds `web/drawcula.wasm` and serves the player. Studio does not need a rebuild when you paste code. Example scenes are compiled into the WebAssembly module, so a scene change needs `sh run.sh` again.

## Checks

```sh
blood check
blood test
blood build --target wasm32-unknown-unknown --emit cdylib -o web/drawcula.wasm
```

CI runs those three commands on every push and pull request.

## Add an example scene

1. Add `examples/09-name.blood` with a `paint_*` function and a short comment that says what the scene teaches.
2. Wire it in `scenes.blood`: count, name, title, file, group, duration, and the `paint_scene` match.
3. Keep the scene 1280x720. The gallery player uses that size.
4. Run `blood test` and `sh run.sh`, then open the Examples tab and confirm View source shows the new file.

## Add a project example

1. Add a short JSON file in `examples/`, with a `steps` array.
2. Add its label and one-line blurb to `examples/projects.json`.
3. Run `sh run.sh`, open the Examples tab, and confirm one click loads the project in Studio.
4. Render it with `node cli/drawcula.js examples/your-file.json -o /tmp/example.png`.

## Add a language to the highlighter

Blood, Rust, JavaScript, TypeScript, Python, C, C++, Kotlin, Swift, SQL, Bash, JSON, YAML, and TOML go through the Blood `syntax` package. `syntax.start(lang)` already accepts those names.

Go, Java, Zig, C#, PHP, Ruby, HTML, CSS, Markdown, and Dockerfile are lexed in `highlight.blood`, because the syntax package does not include them. To add another language the package does not know:

1. Write a line lexer that returns `syntax.Span` values.
2. Call it from `draw_code_fx`, `draw_code_spotlight`, `draw_line_at`, and `collect_tokens` in `code.blood`, the same way Go is handled.
3. Add the language to the Studio picker in `web/player.js`.
4. Add a short highlighted sample to `examples/03-typing.blood` if the language should show up in the gallery.

## Branches and pull requests

- Branch from the latest `main`.
- Use a short branch name, such as `fix-go-comments` or `example-camera-notes`.
- Keep a pull request focused on one change.
- Say what you tested: `blood check`, `blood test`, and a browser preview if the player changed.
- Do not commit `web/drawcula.wasm`. `run.sh` builds it.

## Good first issues

- A new example scene that teaches one function.
- A clearer comment in an existing example.
- A highlighter bug on a short Go, Python, or TypeScript snippet.
- A Studio preset that shows one idea in two or three steps.
- README wording that a newcomer got stuck on.

Open an issue before a large change, so the demo stays small enough to present.
