# Gamr

Gamr is a set of five independent utilities for 2D browser games. Each has its own import path and zero runtime dependencies.

[Play Starfall Salvage and the examples](https://ahdxb.github.io/Gamr/) · [Download Gamr 1.0.1](https://github.com/ahdxb/Gamr/releases/tag/v1.0.1)

## Install from the release ZIP

Under **Assets** on the release page, choose `gamr-1.0.1.zip` and unzip it. In your own project, install the package from the extracted `release` folder. Replace the path below with your own.

```sh
npm install /path/to/gamr-1.0.1/release/gamr-1.0.1.tgz
```

Save this as `coin.mjs` and run `node coin.mjs`. It prints `true`.

```js
import { overlaps } from 'gamr/collision'

const player = { x: 3, y: 1, width: 2, height: 2 }
const coin = { x: 4, y: 2, radius: .5 }
console.log(overlaps(player, coin))
```

For a browser project, use the same import in JavaScript served by a bundler such as Vite. A bundler resolves npm import paths for the browser.

## Play the downloaded demos

With Python 3 installed, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory browser` from the extracted folder. Open http://127.0.0.1:8080/ and choose a demo. Press Ctrl+C to stop the server.

## Run the examples from source

In a Gamr source checkout, install Node.js 26, which includes npm, then run these commands from the source folder.

```sh
npm ci
npm run dev
```

Open the address printed in the terminal and choose **Play Starfall Salvage**. Catch gold stars and steer clear of red debris. Use the arrow keys, A and D, or hold the on-screen buttons. The first star falls near the middle. Three debris hits end the run. Press Ctrl+C in the terminal to stop the server.

The menu also lists a small example for each module. Their source locations are listed below.

| Example | What to try |
| --- | --- |
| Timing, `examples/timing/` | Start a countdown, pause it, then watch ships launch and move on fixed updates. |
| Input, `examples/input/` | Move and jump with keys or touch controls. Detach the controls and try again. |
| Maths, `examples/maths/` | Tap a target for the square to follow. Reset twice with the same seed to get the same spawn positions. |
| Collision, `examples/collision/` | Touch an edge or corner, then preview the first hit along a sweep. |
| Audio, `examples/audio/` | Start audio, trigger overlapping effects and adjust the music level. |

Run the source checkout's headless Collision example without a browser.

```sh
npm run build
node examples/collision/collect.mjs
node examples/collision/sweep.mjs
```

Expect **Score 1 · 1 coin left**. The script removes a coin when it overlaps the player. Gamr checks the shapes. The game decides how to award the point. The sweep script prints **First hit: crate** and **All hits: crate, gate** using the collision times along one path.

## Build and test from source

- `npm run build` writes JavaScript and TypeScript declarations into `dist/`. Rebuild after editing `src/`.
- `npm test` checks that all five modules import in Node and tests the behaviour of Timing, Maths and Collision.
- `npm run test:chrome` tests the examples, game, Input and Audio in Google Chrome. Install Chrome first.
- `npm run check` runs both the Node and Chrome suites.
- `npm run test:pages` separately builds and tests the static site locally with Python 3 and Chrome.
- `npm run release:local` verifies a clean install and a collision-only bundle before writing `release/gamr-1.0.1.tgz`.
- `npm run build:pages` uses Python 3 to build the static site in `release/preview/Gamr/`. Serve `release/preview/` to test the site at `/Gamr/`.
- `npm run release:zip` requires Python 3. It repeats the package checks and bundles the verified archive, source, examples and docs in `release/gamr-1.0.1.zip`.

[API reference](docs/API.md) · [Test record](docs/TESTING.md) · [Release notes](docs/RELEASE-NOTES.md) · [Notices](NOTICE.md)

## Licensing

Gamr code and documentation © 2026 ahdxb use the [MIT licence](LICENSE). The original game artwork and example sounds use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [asset credits and example attribution](NOTICE.md).
