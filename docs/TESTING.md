# Testing Gamr 1.0.0

From the source folder, with Node.js, npm, Python 3 and Google Chrome installed, run these commands.

```sh
npm ci
npm run check
npm run test:pages
npm run release:zip
```

Expect 62 Node tests, 23 Chrome tests, one static site test and a verified `release/gamr-1.0.0.tgz` archive. The browser suite uses loopback port 4173 and a separate Vite cache from the preview server.

## Local release checks · 18 December 2026

The 1.0.0 build passed 62 Node and 23 Chrome tests. A separate Chrome test served the static files on loopback port 4183 under `/Gamr/`. It opened all six demos, checked the countdown, input toggle, spawn list, sweep result, soundboard readiness, game sound request and first point, then checked navigation and credits. No live deployment was tested.

## Phase 7 results · 18 December 2026

Apple Silicon Mac, macOS 27.2.1, Node 26.14.0, npm 11.21.3 and Chrome 159.0.8154.107.

| Check | Observed result |
| --- | --- |
| Node and simulated time | Fixed updates agreed at 30, 60, 120 and 144 simulated frames per second. At 144 Hz for one simulated minute, 0.1-second and 0.2-second timers fired exactly 600 and 300 times. A five-second gap retained all launch events and ship updates. Tests covered batch limits, fractional backlog, pause, cancellation, suspension after accumulated time from shorter advances, the exact ten-second boundary, and resumed catch-up with protection for fresh overloads. The resume regression queued 12.021 seconds and confirmed that 160 advances at 16 milliseconds kept draining the approved time without another suspension. |
| Maths and collision | Checked movement limits, reproducible mixed random calls and endpoint rules. Sweeps covered all four shape pairings, moving targets, initial overlap, sliding, grazing, corner normals and endpoint hits. Ran the headless sweep example and observed crate first, then crate and gate in order. |
| Chrome desktop automation | All five examples ran. The timing example reported queued time during suspension and caught up after resume. Both timing browser tests also ran ten times each. Input checks covered quick taps, combined bindings, synthetic simultaneous touches and cancellation, focus loss, cleanup and real browser mouse capture through a drag. Game checks covered catches, damage, replay, coexisting boards and cleanup on restart. |
| Chrome phone emulation | Started and paused the game with taps, held a simulated touch direction and checked small-viewport fit. |
| Automated audio | Chrome decoded the included WAV files, retried a failed request, started concurrent voices, looped, paused and resumed, mixed and muted buses, and released resources. |
| Package | Installed the private archive into an empty npm project offline. Verified archive contents, documentation links, independent imports, TypeScript declarations and a browser bundle whose only Gamr module was Collision. |

The 1.0.0 ZIP contained all 24 static files byte for byte and the verified npm archive. It passed an integrity check on 18 December 2026. It excluded PROJECT.md and AGENTS.md. Both Collision scripts ran from the extracted download and printed the expected score and hit order.

### Phase 7 Safari smoke checks · 18 December 2026

Desktop Safari 27.2 (build 22625.2.8.11.9) on Apple Silicon macOS 27.2.1. The checks used native UI automation against the local Vite preview. Safari WebDriver required configuration and was unavailable for this run.

| Check | Observed result |
| --- | --- |
| Starfall Salvage | Loaded the start screen. Play, Escape to pause, Resume, Restart and the Pause button responded. Live steering, catches, damage and score reset after a catch remain unverified because the page received no animation frames. |
| Soundboard | Playback controls started disabled. Start audio reached “Ready.” after the WAV files loaded. Clicked Catch and Hit and observed music controls change through play, pause, resume and Stop all. Mute toggled on. Close audio reported “Audio is off.” and disabled playback controls again. These checks observed UI state. Audible overlap, looping and volume changes remain unverified. |
| Timing and Input | Timing controls changed through start, pause, resume and reset, but the running countdown stayed at 3.0 seconds. Input detached and reattached its controls, but its canvas remained blank. Movement, jumping, launches and catch-up remain unverified. |
| Maths and Collision | Changing the seed from 42 to 7 changed the displayed spawn positions. Restoring 42 reproduced the original positions. The shape inspector reported rectangle corner contact and showed sweep hits at 23.1% from the default position and 0.0% from edge contact. Follower motion remains unverified. |
| iPhone 17 Simulator, iOS 27.0 | Opened Starfall Salvage in simulated Safari and verified that the playfield, Play and both direction buttons were visible together in landscape. This was a screenshot check. Touch and audio were not exercised. |

A standalone diagnostic page reproduced the animation blocker in desktop Safari, including in a fresh window. Safari reported the page as `hidden` and delivered timer callbacks while `requestAnimationFrame` delivered zero frames. The stalled game and examples therefore remain inconclusive in this session. No Gamr bug was confirmed.

The Phase 6 preview passed desktop Safari 27.2 game and soundboard smoke checks and rendered its game controls on the iPhone 17 Simulator with iOS 27.0 on 17 December 2026.

### Visible Safari retry · 18 December 2026

Safari 27.2 on the same Mac passed the desktop smoke checks using native UI automation against the local Pages build at `/Gamr/`. The countdown initially stayed at 3.0. Entering full screen got animation running. After returning to a standard window, the countdown advanced from 2.7 to 0.2 seconds and a resumed game gained a point and lost one hull unit. The initial stall's cause is still uncertain.

- Starfall Salvage scored catches and took damage. Escape and Pause stopped play. Resume continued the run. Restart changed score, best and hull from 5, 5, 2 to 0, 5, 3. The next run scored again.
- Timing held at five launches while paused, reached eight after resume and reset to zero. Input showed the block airborne on the right, then grounded farther left after keyboard input. In Maths the square reached the next target.
- Collision reported a first hit at 23.1% and 0.0% at edge contact. Audio reached Ready, accepted Catch and Hit, switched music controls through play, pause and resume, and disabled playback after closing. This checked the interface only.

### Device Hub and audio review · 18 December 2026

**iPhone 17 Simulator, iOS 27.0, Safari 27.0.** Device Hub listed only simulators. Single simulated touches moved the ship and the Input block. Starfall scored and paused on returning from Home. A 650 ms hold on the right arrow also selected its glyph, showing blue selection handles. The soundboard reached Ready and its music controls responded after backgrounding. Playback was muted. This run did not confirm a jump, simultaneous touches, cancellation, post-resume game movement or an actual audio interruption.

**Chrome 159 recordings on macOS 27.2.1.** Automated checks of the browser's mixed audio confirmed overlapping effects 53 ms apart, repeating four-second music, independent volume controls, quarter-level master gain, mute, pause, resume and stop.

**Listening review.** Reviewed the four browser recordings directly, using shorter excerpts for the longer files. The high Catch and lower Hit were distinguishable together. The music repeated without an obvious click or gap across all three loop boundaries. Level changes, mute, effects during a music pause, resume and stop were audible as expected. This covers Chrome's recorded mix only. No physical speakers, headphones or iPhone audio output were tested.

### Final steering retest · 18 December 2026

The example pads now disable Safari text selection and the long-press menu. In Device Hub, Safari 27.0 on the iPhone 17 Simulator ran the rebuilt Pages game in landscape. Holding the right arrow for 650 ms moved the ship right. Holding the left arrow for 1,150 ms moved it back left. Neither label showed selection handles or a menu after release. The ship stayed at its new position after the left press ended.

The final run passed all 62 Node tests, 23 Chrome tests and the static site check. Chrome phone emulation also checked that both pads disable selection and that no text was selected after each simulated hold.

## Deferred beyond v1

Physical iPhone testing is deferred. Check direction plus Jump, staggered releases, interruption while holding a pad and movement after resume. Listen to effects and music before and after a real audio interruption.
