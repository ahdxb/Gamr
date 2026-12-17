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

### Create and advance a clock

`createClock()` starts at zero and runs 60 updates per second by default. Pass options when creating the clock. For example, `createClock({ frequency: 30, maxSteps: 3 })` runs 30 updates per second with at most three updates per call. Each update receives the same `step` in seconds.

Call `clock.advance(seconds, update)` once per frame. Divide the difference between animation frame timestamps by 1,000 to get seconds. The call returns the number of updates it ran. Draw afterwards, even when that number is zero.

- `elapsed` is game time in seconds, counting whole steps.
- `delta` equals `step` during an update. It is zero after a call that ran no updates or ended paused.

### Schedule timers

- `clock.after(seconds, callback)` fires once.
- `clock.every(seconds, callback)` repeats at intervals measured from the original start.

Both require a positive delay and return a function you can call to cancel the timer. Due timers run in deadline order before each game update. A repeating timer can fire several times in one step. A new timer first becomes eligible on the next step.

### Pause and resume

`clock.pause()` lets the current step finish, then freezes game time. While paused or suspended, `advance` ignores new time and keeps any time already queued. Call `clock.resume()` to continue. The [Timing example](https://ahdxb.github.io/Gamr/examples/timing/) pauses when the tab is hidden and resets the frame timestamp on resume.

### Catch up after slow frames

Each call to `advance` runs at most five updates by default. Set `maxSteps` to change this limit. The clock keeps unused seconds in `backlog`, including fractions of a step. Call `clock.advance(0, update)` to process another batch without adding time.

### Handle long interruptions

By default, a backlog **over 10 seconds** suspends the clock before any updates run. Exactly 10 seconds is allowed. Set `suspendAfter` in seconds to change the limit, or use `false` to disable it.

1. On suspension, `paused` and `suspended` become true. The optional `onSuspend(backlog)` callback receives the total queued seconds.
2. Call `clock.resume()` to approve the queued time. Subsequent calls to `advance` process it in batches.
3. During catch-up, only newly queued time counts towards another suspension. Once the approved time has been processed, the limit applies to the whole remaining backlog again.

### Callback errors

Callbacks run synchronously. Calling `advance` from a callback on the same clock throws. If a callback throws, the error reaches the caller and stops the batch. Later steps stay queued.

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
- Focus leaving the keyboard root releases its keys. Pointer cancellation, lost pointer capture, window blur and page hiding also release the affected sources.
- Call `destroy()` to detach listeners, release captures and clear state. Afterwards, `bindKey` and `bindPointer` throw. `update()` remains safe and returns nothing. All three queries return `false` for valid action names. Create a new controller to attach again.

Find the source example in `examples/input/`.

## Maths · `gamr/maths`

```js
import { createRandom, moveTowards } from 'gamr/maths'

const random = createRandom(42)
console.log(random.int(0, 9)) // 6
console.log(moveTowards({ x: 0, y: 0 }, { x: 3, y: 4 }, 2.5)) // { x: 1.5, y: 2 }
```

- `clamp(value, min, max)` keeps a number within both endpoints. `wrap(value, min, max)` wraps into a range that includes the minimum and excludes the maximum. For example, `wrap(-1, 0, 8)` returns `7`.
- `lerp(start, end, amount)` interpolates between two numbers. An amount of 0 means start, 1 means end and .5 means halfway. An amount below 0 or above 1 throws a `RangeError`.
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
- `load(url)` fetches and decodes a short clip into an `AudioBuffer`. Calling `load` before `activate` throws immediately. Each session caches successful loads by URL. You can retry a failed load. The browser must be able to fetch the URL and decode its format. The full sound is kept in memory until disposal.
- `play(buffer, { bus = 'effects', loop = false })` starts a new voice. Use `bus: 'music'` for music and `loop: true` to repeat. Simultaneous calls start independent voices. Each voice has a `state` of `playing`, `paused` or `stopped`. Call `pause()`, `resume()` or `stop()`. Resume continues at the paused position. A stopped or finished voice can be replayed by calling `play()` again.
- `setVolume(channel, level)` accepts `master`, `music` or `effects` and a level from 0 to 1, default 1. The master level multiplies each bus level. `setMuted(true)` silences output while play positions continue. Unmuting restores the set levels.
- `stopAll()` stops every playing or paused voice. Await `dispose()` when leaving the game. It stops voices, aborts pending fetches, clears cached clips and closes the context. Repeated disposal returns the same promise.
- After disposal, `active` is `false` and `stopAll()` remains safe. `activate()` returns a rejected promise. `load`, `play`, `setVolume` and `setMuted` throw. Create a new session to play again.

The source soundboard is in `examples/audio/`. [Audio credits](../NOTICE.md)
