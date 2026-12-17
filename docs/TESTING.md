# Testing Gamr 1.0.1

From the source folder, with Node.js 26, npm, Python 3 and Google Chrome installed, run these commands.

```sh
npm ci
npm run check
npm run test:pages
npm run release:zip
```

Expect the Node and Chrome suites to pass, followed by a separate local website check. The last command verifies the npm package and creates `release/gamr-1.0.1.zip`. The browser tests use local port 4173 and the website check uses 4183.

## Verification · 18 December 2026

**1.0.1 local checks** — 63 Node tests, 24 Chrome tests and one local website test passed. The added checks cover the five expected exports, interpolation limits, binding after Input cleanup and loading audio before activation or after disposal. The ZIP matched the original file list and rebuilt from an extracted copy without Git. A sample test file was included automatically and a hidden script was excluded.

**Coverage** — Safari, simulator, recorded audio and live deployment results below are from v1.0.0. Desktop checks used an Apple Silicon Mac running macOS 27.2.1, Node 26.14.0, npm 11.21.3 and Chrome 159.0.8154.107 or Safari 27.2.

| Check | Observed result |
| --- | --- |
| Timing in Node | Simulated 30, 60, 120 and 144 frames per second produced consistent updates. Over a simulated minute at 144 frames per second, timers fired 600 and 300 times at intervals of 0.1 and 0.2 seconds. Catch-up preserved events across stalls. Suspension, cancellation and resume checks passed. |
| Maths and Collision in Node | Movement limits, repeatable random sequences and range endpoints passed. Sweeps covered all shape pairings, moving targets, initial overlap, sliding, grazing, corners and endpoint hits. |
| Chrome desktop automation | All five examples ran. Input checks covered quick taps, combined controls, focus loss, pointer capture and cleanup. The game scored catches, took damage, restarted and ran two boards together. |
| Chrome phone emulation and synthetic input | Simulated taps, held directions, simultaneous touches and cancellation passed. Game controls fit the small viewport and long presses avoided text selection. |
| Safari desktop UI automation | On the local website, the game scored, took damage, paused, resumed and restarted. The countdown, launches, keyboard movement, jump, follower and sweep results worked. Soundboard controls responded. |
| iPhone 17 Simulator, iOS 27.0, Safari 27.0 | Single simulated touches moved the ship and Input block. The game paused on returning from Home. Holds of 650 ms right and 1,150 ms left steered without selecting text or opening a menu. Soundboard controls responded after backgrounding with playback muted. |
| Automated audio in Chrome | The browser decoded clips, retried a failed load and released resources. Analysis of recorded audio confirmed effects 53 ms apart, a repeating four-second loop, volume controls, mute, pause, resume and stop. |
| Listening to Chrome recordings | Review of four recordings, using excerpts for longer files, confirmed distinct overlapping effects, level changes, mute, pause, resume and stop. No obvious click or gap was audible across three loop boundaries. |
| Package and ZIP | A clean offline install passed checks for files, documentation links, independent imports, TypeScript declarations and a Collision-only bundle. The ZIP passed integrity checks and contained all 24 static files byte for byte. Both Collision scripts produced the expected results after extraction. |
| Local website and [live demos](https://ahdxb.github.io/Gamr/) | Chrome checked all six demos, navigation and credits under `/Gamr/` locally. Three consecutive live runs passed after waiting for page load. The [v1.0.0 release](https://github.com/ahdxb/Gamr/releases/tag/v1.0.0) tag resolved to `51d0372`. The downloaded ZIP and live homepage matched the local files. |

## Remaining checks

Physical iPhone testing is deferred. Check direction plus Jump, staggered releases, interruption while holding a pad and movement after resume. Listen to effects and music before and after a real audio interruption. The recording review did not test physical speakers, headphones or iPhone output.
