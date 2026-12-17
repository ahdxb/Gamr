# Gamr 1.0.0

Try Starfall Salvage or run the coin example in [Getting started](../README.md). Gamr provides five independent utilities for 2D games. Each works on its own and the game controls drawing and updates.

- Use a single fixed-step clock to update the game and run timers. Catch-up keeps queued time and timer beats. A backlog over ten seconds suspends by default until the game resumes.
- Call `input.update()` before reading `pressed`, `held` and `released`. A quick tap can report both transitions on the next update.
- Use `moveTowards` to follow a target without overshooting. Random generators take an optional seed and offer `float`, `int`, `pick` and `chance`.
- Use `sweep` to find first contact between rectangles or circles moving along straight paths. Starfall Salvage uses it for falling objects and the moving ship.
- Activate Audio from a button or tap, play overlapping effects and control music and effects separately.

To migrate an earlier local preview, move gameplay into `clock.advance(frameSeconds, update)` and remove the separate stepper. Replace each input snapshot with `input.update()` and direct queries. Replace calls to the old random function with `random.float(0, 1)` or a method for the range you need.

The ZIP includes browser demos, source, tests and a local npm archive with JavaScript, declarations and notices. Desktop Safari 27.2 passed live gameplay checks. The Chrome recording review passed. Both steering buttons passed long-press checks in Safari on the iPhone 17 Simulator after a text selection fix. Physical iPhone testing is deferred, including multitouch and audio interruption recovery. See [testing](TESTING.md) for browser coverage and [getting started](../README.md) to install the archive.
