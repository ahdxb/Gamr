# Gamr 1.0.1

[Play the demos](https://ahdxb.github.io/Gamr/) or [install from the ZIP](../README.md). Games using 1.0.0 need no code changes. The public API and runtime behaviour are unchanged.

- Explore all five utilities with editor help for options, units and defaults.
- Find timing examples and input and audio cleanup rules in the [API guide](API.md).
- Check [test coverage](TESTING.md) for browser and device limitations. New tests cover exports, interpolation bounds, input cleanup and audio activation and disposal.
- Release scripts now read module names from the package and verify the finished ZIP.

## 1.0.0

Try Starfall Salvage or run the coin example in [Getting started](../README.md). Gamr provides five independent utilities for 2D games. Each works on its own and the game controls drawing and updates.

- Use a single fixed-step clock to update the game and run timers. Catch-up keeps queued time and timer beats. A backlog over ten seconds suspends by default until the game resumes.
- Call `input.update()` before reading `pressed`, `held` and `released`. A quick tap can report both transitions on the next update.
- Use `moveTowards` to follow a target without overshooting. Random generators take an optional seed and offer `float`, `int`, `pick` and `chance`.
- Use `sweep` to find first contact between rectangles or circles moving along straight paths. Starfall Salvage uses it for falling objects and the moving ship.
- Activate Audio from a button or tap, play overlapping effects and control music and effects separately.

The ZIP includes browser demos, source, tests and a local npm archive with JavaScript, TypeScript declarations and notices. See [Getting started](../README.md) for installation and [Testing](TESTING.md) for browser coverage and limitations.
