# Gamr API

Once Gamr is installed, run this in Node to check whether two shapes overlap.

```sh
node --input-type=module -e "import { overlaps } from 'gamr/collision'; console.log(overlaps({ x: 0, y: 0, width: 2, height: 2 }, { x: 1, y: 1, radius: .5 }))"
```

Expect `true`. All five modules can be imported separately, and importing a module has no browser side effects. The game owns the loop, drawing, bindings and responses. Invalid arguments throw errors. The build includes TypeScript declarations with the full signatures. The example paths below refer to the source checkout.

## Timing · `gamr/timing`

```js
import { createClock } from 'gamr/timing'

const clock = createClock({ frequency: 2 })
clock.after(.5, () => console.log('Go!'))
clock.advance(1, step => console.log('Update by', step, 's'))
```

Expect “Go!” followed by two updates of 0.5 seconds.

- `createClock({ frequency = 60, maxSteps = 5, suspendAfter = 10, onSuspend } = {})` starts at zero. Frequency is the number of updates per second. Every update gets the same `step`, in seconds. `elapsed` counts time in whole ticks and `delta` is the step during updates. Delta is zero after a call that runs no updates or ends paused.
- Call `advance(seconds, update)` once per frame with the time since the last frame. Divide animation frame timestamp differences by 1,000 to convert milliseconds to seconds. Draw after `advance`, even on frames without an update. Each call returns the update count, capped at `maxSteps`. Excess time stays in `backlog` in seconds, including any fraction of a step. Call `advance(0, update)` to process a batch without adding time.
- As soon as the backlog exceeds `suspendAfter` seconds, the clock suspends before running any updates. `paused` and `suspended` become true and the optional `onSuspend(backlog)` callback receives the total queued seconds. A backlog exactly at the limit can still run.
- Call `resume()` to approve the retained time and catch up in batches. While the approved queue drains, new time can still cause another suspension if it alone exceeds the limit. Once all approved time has been processed, the safeguard checks the whole remaining backlog again. Use `suspendAfter: false` to disable automatic suspension.
- `pause()` freezes the clock between updates. Calls to `advance` while paused or suspended ignore new time and keep existing backlog. Call `resume()` to continue. The teaching examples pause on tab hide and reset the frame timestamp on resume.
- `after(seconds, callback)` fires once. `every(seconds, callback)` repeats from its original start time. Both take a positive delay and return a cancellation function. At each step, due timers run in deadline order before the game's update. Several beats can fall in one step. Newly scheduled timers become eligible on the next step. Pausing inside a callback finishes the current step before stopping the batch.
- Callbacks run synchronously. Exceptions propagate and interrupt that batch. Later ticks remain queued. Advancing the same clock recursively throws.

Find the source example in `examples/timing/`.

## Input · `gamr/input`

```js
import { createInput } from 'gamr/input'

const input = createInput(document.querySelector('#play-area'))
input.bindKey('jump', 'Space')
input.bindPointer('jump', document.querySelector('#jump'))

// Inside each game update
input.update()
if (input.pressed('jump')) console.log('Jump!')
```

- `createInput(keyboardRoot)` attaches listeners for keyboard input inside an HTML element. Make the play area focusable with `tabindex="0"`. Use `bindKey(action, code)` with physical key codes such as `KeyA` and `ArrowLeft`. Bound keys suppress their browser default inside the play area, except in editable elements and with Ctrl, Alt or Command. Bind distinct action/code pairs.
- `bindPointer(action, button)` handles the primary mouse button and each touch or pen pointer independently. Use `touch-action: none` on game pads to keep a held direction from scrolling the page. Each binding returns a reusable unbind function. Releasing one source leaves an action held while another source still holds it.
- Call `update()` once per game update, then read `pressed(action)`, `held(action)` and `released(action)`. Reads stay stable until the next update. A quick tap sets both transition flags once with `held` false. Several taps between updates collapse to one pair of flags. A captured pointer stays with its original control if it slides away.
- Focus leaving the keyboard root releases its keys. Pointer cancellation, lost pointer capture, window blur and page hiding also release the affected sources. Call `destroy()` to detach listeners, release captures and clear state. Create a new controller to attach again.

Find the source example in `examples/input/`.

## Maths · `gamr/maths`

```js
import { createRandom, moveTowards } from 'gamr/maths'

const random = createRandom(42)
console.log(random.int(0, 9)) // 6
console.log(moveTowards({ x: 0, y: 0 }, { x: 3, y: 4 }, 2.5)) // { x: 1.5, y: 2 }
```

- `clamp(value, min, max)` keeps a number within both endpoints. `wrap(value, min, max)` wraps into a range that includes the minimum and excludes the maximum. For example, `wrap(-1, 0, 8)` returns `7`.
- `lerp(start, end, amount)` interpolates between two numbers. An amount of 0 means start, 1 means end and .5 means halfway.
- A point or vector is `{ x, y }` with finite coordinates in your game's units. `add(a, b)`, `subtract(a, b)`, `scale(vector, factor)` and `normalize(vector)` return new vectors. Normalizing changes the length to 1 and leaves a zero vector at zero. `length(vector)` and `distance(a, b)` return scalar lengths.
- `direction(from, to)` returns an angle in radians from the positive x axis. A full turn is `2 * Math.PI` radians. In screen coordinates, positive y points down and positive angles turn clockwise. Matching points return zero.
- `moveTowards(position, target, maxDistance)` returns a new point. It travels up to the given non-negative distance and stops at the target. For a follower, pass speed multiplied by the current step in seconds.
- `createRandom(seed?)` accepts an integer from 0 to 4,294,967,295. Use the same seed and calls to replay a sequence, or omit the seed to start from a randomly chosen seed. Generators advance independently. All four methods draw from the same sequence.
  - `float(min, max)` includes the minimum and excludes the maximum. Use it for a fractional spawn coordinate.
  - `int(min, max)` includes both safe integer endpoints. Roll a die with `int(1, 6)`.
  - `pick(items)` chooses an item from a non-empty array, such as a list of possible drops.
  - `chance(probability)` tests a probability from 0 to 1. Use `chance(.25)` for a one-in-four chance.

Find the source example in `examples/maths/`.

## Collision · `gamr/collision`

```js
import { contacts, overlaps } from 'gamr/collision'

const left = { x: 0, y: 0, width: 2, height: 2 }
const right = { ...left, x: 2 }
console.log(contacts(left, right), overlaps(left, right)) // true false
```

A rectangle uses its top-left corner `{ x, y, width, height }` and stays aligned to the x and y axes. A circle uses its center `{ x, y, radius }`. Sizes are positive, coordinates are finite and fractional positions are allowed. Use the same units for both shapes. A rectangle's right and bottom edges must be representable at its position.

- `contains(shape, point)` checks a point `{ x, y }`. A point on the boundary counts as inside.
- `contacts(a, b)` accepts any two shapes and counts shared edges and tangent points. `overlaps(a, b)` requires positive shared area. Both work in either argument order.
- These checks compare current positions. Use `sweep` when a fast object could pass through a target between updates.

```text
Separate         Edge contact       Corner contact      Overlap
┌───┐  ┌───┐     ┌───┬───┐          ┌───┐               ┌───┐
│ A │  │ B │     │ A │ B │          │ A │               │ A ├─┐
└───┘  └───┘     └───┴───┘          └───┼───┐           └─┬─┘B│
                                        │ B │             └───┘
false / false    true / false       true / false        true / true
```

Results show `contacts / overlaps`. Try the source checkout’s shape inspector in `examples/collision/` for circle tangency, or run `node examples/collision/collect.mjs` after building from source.

### Sweep through a path

```js
import { sweep } from 'gamr/collision'

const ball = { x: 0, y: 2, radius: 1 }
const wall = { x: 4, y: 0, width: 1, height: 4 }
console.log(sweep(ball, { x: 12, y: 0 }, wall))
// { time: 0.25, position: { x: 3, y: 2 }, normal: { x: -1, y: 0 } }
```

- `sweep(shape, movement, target, targetMovement?)` checks one pair of rectangles or circles translating along straight paths. Both movements are displacements over the same update. The target stands still by default.
- The result is `null` for a miss or a hit with `time` from 0 to 1. The `position` is the moving shape's origin in world coordinates. The `normal` is a unit vector pointing away from the struck surface. Overlap at the start returns time zero with the nearest separating direction. Sharp corners and tied separating faces use the first eligible face in left, right, top, bottom order.
- Start-of-path contact counts only when moving into the surface. Sliding, remaining still and moving away are allowed. Contact reached later in the path includes tangent and endpoint hits.
- For several targets, sweep each pair, collect the hits and sort by `time`. The first entry is the earliest hit. Try `node examples/collision/sweep.mjs` from a built checkout. The game decides how to respond, separate shapes and resolve simultaneous hits.

## Audio · `gamr/audio`

```js
import { createAudio } from 'gamr/audio'

const audio = createAudio()
document.querySelector('#play').addEventListener('click', async () => {
  try {
    await audio.activate()
    const sound = await audio.load('./sounds/catch.wav')
    audio.play(sound)
  } catch (error) {
    console.error(error.message)
  }
})
```

- `createAudio()` creates an independent session. Call and await `activate()` from a user gesture such as a click or tap. That is when it creates or resumes the browser audio context. `active` reports whether the context is running. Call `activate()` again from a gesture if the browser interrupts audio.
- `load(url)` fetches and decodes a short clip into an `AudioBuffer`. It caches successful loads per URL and session, and a failed load can be retried. The browser must be able to fetch the URL and decode its format. The full sound is kept in memory until disposal.
- `play(buffer, { bus = 'effects', loop = false })` starts a new voice. Use `bus: 'music'` for music and `loop: true` to repeat. Simultaneous calls start independent voices. Each voice has a `state` of `playing`, `paused` or `stopped`. Call `pause()`, `resume()` or `stop()`. Resume continues at the paused position. A stopped or finished voice can be replayed by calling `play()` again.
- `setVolume(channel, level)` accepts `master`, `music` or `effects` and a level from 0 to 1, default 1. The master level multiplies each bus level. `setMuted(true)` silences output while play positions continue. Unmuting restores the set levels.
- `stopAll()` stops every playing or paused voice. Await `dispose()` when leaving the game. It stops voices, aborts pending fetches, clears cached clips and closes the context. Repeated disposal returns the same promise.

The source soundboard is in `examples/audio/`. [Audio credits](../NOTICE.md)
