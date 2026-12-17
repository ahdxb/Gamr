import { execFileSync } from 'node:child_process'
import { describe, expect, test } from 'vitest'
import { createClock } from 'gamr/timing'
import { add, clamp, createRandom, direction, distance, length, lerp, moveTowards, normalize, scale, subtract, wrap } from 'gamr/maths'
import { contacts, contains, overlaps, sweep } from 'gamr/collision'

describe('timing', () => {
  test.each([30, 60, 120, 144])('%d Hz reaches the same elapsed time and timer count', hz => {
    const clock = createClock()
    let repeats = 0
    let steps = 0
    clock.every(.25, () => repeats++)
    for (let frame = 0; frame < hz; frame++) {
      clock.advance(1 / hz, dt => {
        expect(dt).toBe(1 / 60)
        expect(clock.delta).toBe(dt)
        steps++
      })
    }
    expect(clock.elapsed).toBe(1)
    expect(repeats).toBe(4)
    expect(steps).toBe(60)
  })

  test('pause ignores new time and preserves queued time including fractions', () => {
    const clock = createClock({ frequency: 4, maxSteps: 2 })
    const update = () => {}
    let calls = 0
    clock.after(.75, () => calls++)
    expect(clock.advance(.875, update)).toBe(2)
    clock.pause()
    expect(clock.advance(5, update)).toBe(0)
    expect([clock.elapsed, clock.delta, clock.backlog, calls]).toEqual([.5, 0, .375, 0])
    clock.resume()
    expect(clock.advance(0, update)).toBe(1)
    expect([clock.elapsed, clock.delta, clock.backlog, calls]).toEqual([.75, .25, .125, 1])
    expect(clock.advance(.125, update)).toBe(1)
  })

  test.each([[.1, 600], [.2, 300]])('keeps a %d s cadence through one minute at 144 Hz', (interval, count) => {
    const clock = createClock()
    let calls = 0
    clock.every(interval, () => calls++)
    for (let frame = 0; frame < 8640; frame++) clock.advance(1 / 144, () => {})
    expect(clock.elapsed).toBe(60)
    expect(calls).toBe(count)
  })

  test('a five-second gap preserves each launch and the updates between launches', () => {
    const clock = createClock()
    const ships = []
    clock.every(1, () => ships.push(0))
    const moveShips = () => {
      for (let index = 0; index < ships.length; index++) ships[index]++
    }
    expect(clock.advance(5, moveShips)).toBe(5)
    while (clock.advance(0, moveShips)) { /* drain the backlog */ }
    expect(ships).toEqual([241, 181, 121, 61, 1])
    expect(clock.elapsed).toBe(5)
    expect(clock.backlog).toBe(0)
  })

  test('the safeguard accepts exactly ten seconds and retains a longer backlog until resumed', () => {
    const notices = []
    const clock = createClock({ frequency: 1, onSuspend: backlog => {
      expect(clock.suspended).toBe(true)
      expect(clock.backlog).toBe(10.25)
      notices.push(backlog)
    } })
    const update = () => {}
    expect(clock.advance(10, update)).toBe(5)
    expect(clock.advance(0, update)).toBe(5)
    expect(clock.advance(10.25, update)).toBe(0)
    expect(clock.paused).toBe(true)
    expect(clock.advance(20, update)).toBe(0)
    expect(notices).toEqual([10.25])
    clock.resume()
    expect(clock.suspended).toBe(false)
    expect(clock.advance(0, update)).toBe(5)
    expect(clock.backlog).toBe(5.25)
  })

  test('two six-second advances suspend on total backlog before the second batch', () => {
    const notices = []
    const clock = createClock({ onSuspend: backlog => notices.push(backlog) })
    let updates = 0
    let beats = 0
    const update = () => updates++
    clock.every(1, () => beats++)
    expect(clock.advance(6, update)).toBe(5)
    expect(clock.advance(6, update)).toBe(0)
    expect(clock.elapsed).toBe(5 / 60)
    expect(clock.backlog).toBe(12 - 5 / 60)
    expect(notices).toEqual([clock.backlog])
    expect([updates, beats]).toEqual([5, 0])

    clock.resume()
    expect(clock.advance(0, update)).toBe(5)
    expect(clock.backlog).toBeGreaterThan(10)
    while (clock.advance(0, update)) { /* drain the approved backlog */ }
    expect([clock.elapsed, clock.backlog, updates, beats]).toEqual([12, 0, 720, 12])
    expect(notices).toHaveLength(1)
  })

  test('sustained smaller advances keep running at exactly ten seconds and suspend above it', () => {
    const notices = []
    const clock = createClock({ frequency: 2, maxSteps: 1, onSuspend: backlog => notices.push(backlog) })
    const update = () => {}
    for (let frame = 0; frame < 19; frame++) expect(clock.advance(1, update)).toBe(1)
    // The 19th call queued exactly ten seconds before completing its half-second tick.
    expect(clock.backlog).toBe(9.5)
    expect(clock.advance(1, update)).toBe(0)
    expect(notices).toEqual([10.5])
  })

  test('the approved queue keeps draining across the threshold at ordinary frame intervals', () => {
    const notices = []
    const clock = createClock({ onSuspend: backlog => notices.push(backlog) })
    const update = () => {}
    expect(clock.advance(12.021, update)).toBe(0)
    clock.resume()
    expect(clock.advance(0, update)).toBe(5)
    for (let frame = 0; frame < 160; frame++) clock.advance(.016, update)
    expect(clock.suspended).toBe(false)
    expect(clock.backlog).toBeCloseTo(12.021 + 160 * .016 - 805 / 60)
    expect(notices).toEqual([12.021])
  })

  test('the safeguard counts all remaining time once the approved time has been processed', () => {
    const notices = []
    const clock = createClock({ frequency: 1, maxSteps: 1, onSuspend: backlog => notices.push(backlog) })
    const update = () => {}
    expect(clock.advance(13, update)).toBe(0)
    clock.resume()
    for (let tick = 0; tick < 3; tick++) expect(clock.advance(0, update)).toBe(1)
    expect(clock.backlog).toBe(10)
    expect(clock.advance(.25, update)).toBe(1)
    for (let tick = 0; tick < 9; tick++) expect(clock.advance(0, update)).toBe(1)
    expect(clock.elapsed).toBe(13)
    expect(clock.backlog).toBe(.25)
    expect(clock.advance(10, update)).toBe(0)
    expect(notices).toEqual([13, 10.25])
  })

  test('a fresh large gap suspends even while an approved backlog is draining', () => {
    const notices = []
    const clock = createClock({ frequency: 1, maxSteps: 1, onSuspend: backlog => notices.push(backlog) })
    const update = () => {}
    expect(clock.advance(20, update)).toBe(0)
    clock.resume()
    expect(clock.advance(0, update)).toBe(1)
    expect(clock.advance(10.25, update)).toBe(0)
    expect(clock.backlog).toBe(29.25)
    expect(notices).toEqual([20, 29.25])
  })

  test('new time can accumulate into another overload while an approved backlog drains', () => {
    const notices = []
    const clock = createClock({ frequency: 1, maxSteps: 1, onSuspend: backlog => notices.push(backlog) })
    const update = () => {}
    expect(clock.advance(20, update)).toBe(0)
    clock.resume()
    for (let frame = 0; frame < 10; frame++) expect(clock.advance(1, update)).toBe(1)
    expect(clock.backlog).toBe(20)
    expect(clock.advance(1, update)).toBe(0)
    expect(notices).toEqual([20, 21])
  })

  test('the safeguard can be configured or disabled', () => {
    const update = () => {}
    const custom = createClock({ suspendAfter: .25 })
    expect(custom.advance(.5, update)).toBe(0)
    expect(custom.suspended).toBe(true)
    const continuous = createClock({ suspendAfter: false })
    expect(continuous.advance(360, update)).toBe(5)
    expect(continuous.backlog).toBeCloseTo(360 - 5 / 60)
  })

  test('preserves timer deadline order even when several beats fall in one tick', () => {
    const clock = createClock({ frequency: 2 })
    const calls = []
    clock.every(.125, () => calls.push('repeat'))
    clock.after(.2, () => calls.push('once'))
    clock.advance(.5, () => calls.push('update'))
    expect(calls).toEqual(['repeat', 'once', 'repeat', 'repeat', 'repeat', 'update'])
  })

  test('timers can cancel themselves, cancel another due timer and schedule a new timer', () => {
    const clock = createClock({ frequency: 1 })
    const calls = []
    const cancelFirst = clock.every(1, () => {
      calls.push('first')
      cancelFirst()
      cancelSecond()
      clock.after(1, () => calls.push('new'))
    })
    const cancelSecond = clock.after(1, () => calls.push('second'))
    clock.advance(1, () => {})
    expect(calls).toEqual(['first'])
    clock.advance(1, () => {})
    expect(calls).toEqual(['first', 'new'])
  })

  test('pausing during an update leaves remaining ticks queued', () => {
    const clock = createClock({ frequency: 1 })
    expect(clock.advance(4, () => clock.pause())).toBe(1)
    expect(clock.backlog).toBe(3)
    expect(clock.delta).toBe(0)
    clock.resume()
    expect(clock.advance(0, () => {})).toBe(3)
  })

  test('invalid time arguments leave state intact', () => {
    const clock = createClock()
    expect(() => clock.advance(-1, () => {})).toThrow('received -1')
    expect(() => clock.advance(1, null)).toThrow('update function')
    expect(() => clock.every(0, () => {})).toThrow('received 0')
    expect(() => clock.after(1, null)).toThrow('callback')
    expect(clock.elapsed).toBe(0)
    expect(clock.backlog).toBe(0)
    expect(() => createClock({ maxSteps: 1.5 })).toThrow('received 1.5')
    expect(() => createClock({ frequency: 0 })).toThrow('frequency')
  })
})

describe('maths', () => {
  test('wraps negative values and excludes the upper endpoint', () => {
    expect(wrap(-.25, 0, 8)).toBe(7.75)
    expect(wrap(12, 4, 12)).toBe(4)
    expect(wrap(-2, -3, 1)).toBe(-2)
    expect(wrap(-13, -3, 1)).toBe(-1)
    expect(clamp(2.125, 0, 3)).toBe(2.125)
    expect(clamp(9, 0, 3)).toBe(3)
  })

  test('interpolation preserves endpoints and fractions', () => {
    expect([0, .25, 1].map(amount => lerp(.5, 4.5, amount))).toEqual([.5, 1.5, 4.5])
  })

  test('2D operations use radians and handle zero vectors', () => {
    const origin = { x: 0, y: 0 }
    const point = { x: 3, y: 4 }
    expect(add(point, point)).toEqual({ x: 6, y: 8 })
    expect(subtract(point, point)).toEqual(origin)
    expect(scale(point, .5)).toEqual({ x: 1.5, y: 2 })
    expect(length(point)).toBe(5)
    expect(distance(origin, point)).toBe(5)
    expect(direction(origin, { x: 0, y: 4 })).toBe(Math.PI / 2)
    expect(direction(origin, origin)).toBe(0)
    expect(normalize(origin)).toEqual(origin)
    expect(normalize(point)).toEqual({ x: .6, y: .8 })
  })

  test('moves towards a target in game units and returns a fresh point', () => {
    const position = { x: 0, y: 0 }
    const target = { x: 3, y: 4 }
    expect(moveTowards(position, target, 2.5)).toEqual({ x: 1.5, y: 2 })
    expect(moveTowards(position, target, 0)).toEqual(position)
    expect(moveTowards(position, target, 10)).toEqual(target)
    expect(moveTowards(position, target, 5)).not.toBe(target)
    expect(moveTowards(position, position, 0)).not.toBe(position)
    const edge = Number.MAX_VALUE
    expect(moveTowards({ x: -edge, y: -edge }, { x: edge, y: edge }, edge).x).toBeCloseTo(-edge * (1 - Math.SQRT1_2), -295)
    expect(() => moveTowards(position, target, -1)).toThrow('received -1')
  })

  test('seeded streams share draws across methods and advance independently', () => {
    const random = createRandom(42)
    const reference = createRandom(42)
    expect(random.float(0, 1)).toBe(.6011037519201636)
    reference.float(0, 1)
    expect(random.int(-2, 5)).toBe(Math.floor(reference.float(0, 1) * 8) - 2)
    const items = ['coin', 'star']
    expect(random.pick(items)).toBe(items[Math.floor(reference.float(0, 1) * items.length)])
    expect(random.chance(.3)).toBe(reference.float(0, 1) < .3)
    expect(random.float(0, 1)).toBe(reference.float(0, 1))
    expect(createRandom(0).float(0, 1)).not.toBe(.6011037519201636)
  })

  test('random ranges include or exclude the documented endpoints', () => {
    const random = createRandom()
    expect(random.int(3, 3)).toBe(3)
    const die = createRandom(42)
    const rolls = new Set(Array.from({ length: 100 }, () => die.int(1, 6)))
    expect([...rolls].sort()).toEqual([1, 2, 3, 4, 5, 6])
    expect(Number.isSafeInteger(random.int(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER))).toBe(true)
    expect(random.float(1, 1 + Number.EPSILON)).toBe(1)
    expect(random.chance(0)).toBe(false)
    expect(random.chance(1)).toBe(true)
    expect(() => random.float(1, 1)).toThrow('min < max')
    expect(() => random.int(1.1, 2)).toThrow('integer')
    expect(() => random.pick([])).toThrow('non-empty')
    expect(() => random.chance(1.1)).toThrow('probability')
  })

  test('rejects invalid coordinates, ranges and seeds', () => {
    expect(() => clamp(NaN, 0, 1)).toThrow('NaN')
    expect(() => wrap(1, 2, 2)).toThrow('wrap width')
    expect(() => lerp(0, 1, -.1)).toThrow(RangeError)
    expect(() => lerp(0, 1, 2)).toThrow('received 2')
    expect(() => length({ x: 1, y: Infinity })).toThrow('Infinity')
    expect(() => createRandom(-1)).toThrow('received -1')
  })
})

describe('collision', () => {
  const box = { x: .25, y: .5, width: 4, height: 4 }
  const circle = { x: 1, y: 1, radius: 1 }
  const checks = [
    ['rectangle separation', box, { ...box, x: 5 }, false, false],
    ['rectangle edge', box, { ...box, x: 4.25 }, false, true],
    ['rectangle corner', box, { ...box, x: 4.25, y: 4.5 }, false, true],
    ['fractional overlap', box, { ...box, x: 4.125 }, true, true],
    ['rectangle containment', box, { x: 1, y: 1, width: 1, height: 1 }, true, true],
    ['circle separation', circle, { ...circle, x: 3.01 }, false, false],
    ['circle tangent', circle, { ...circle, x: 3 }, false, true],
    ['circle containment', circle, { ...circle, radius: .5 }, true, true],
    ['mixed containment', box, { x: 2, y: 2, radius: .25 }, true, true],
    ['mixed edge', box, { x: 5.25, y: 2, radius: 1 }, false, true],
    ['mixed corner tangent', box, { x: 7.25, y: 8.5, radius: 5 }, false, true],
    ['mixed corner separation', box, { x: 7.25, y: 8.5, radius: 4.9 }, false, false],
    ['mixed corner overlap', box, { x: 7.25, y: 8.5, radius: 5.1 }, true, true]
  ]

  test.each(checks)('%s is symmetric', (_case, a, b, overlap, contact) => {
    expect([overlaps(a, b), overlaps(b, a)]).toEqual([overlap, overlap])
    expect([contacts(a, b), contacts(b, a)]).toEqual([contact, contact])
  })

  test('point queries include the boundary', () => {
    expect(contains(box, { x: .25, y: 4.5 })).toBe(true)
    expect(contains(box, { x: .24, y: 4.5 })).toBe(false)
    expect(contains(circle, { x: 2, y: 1 })).toBe(true)
    expect(contains(circle, { x: 2, y: 2 })).toBe(false)
  })

  test('invalid shapes throw even if far from each other', () => {
    expect(() => overlaps(box, { x: 1000, y: 1000, radius: 0 })).toThrow('radius')
    expect(() => contacts({ ...box, width: -1 }, circle)).toThrow('width')
    expect(() => contains({ ...box, radius: 2 }, circle)).toThrow('both')
  })

  test('headless example removes exactly one coin', () => {
    const result = execFileSync(process.execPath, ['examples/collision/collect.mjs'], { encoding: 'utf8' })
    expect(result.trim()).toBe('Score 1 · 1 coin left')
  })
})

describe('collision sweeps', () => {
  const still = { x: 0, y: 0 }
  const box = { x: 0, y: 0, width: 2, height: 2 }
  const circle = { x: 1, y: 1, radius: 1 }

  test.each([
    ['rect–rect', { ...box, x: -5 }, box, .3, -2],
    ['circle–circle', { ...circle, x: -5 }, circle, .4, -1],
    ['circle–rect', { ...circle, x: -5 }, box, .4, -1],
    ['rect–circle', { ...box, x: -5 }, circle, .3, -2]
  ])('%s catches fast travel through the target', (_label, a, b, time, x) => {
    expect(sweep(a, { x: 10, y: 0 }, b)).toEqual({
      time, position: { x, y: a.y }, normal: { x: -1, y: 0 }
    })
  })

  test('relative travel preserves the moving shape’s world position', () => {
    const moving = { ...box, x: -5 }
    expect(sweep(moving, { x: 2, y: 0 }, box, { x: -4, y: 0 })).toEqual({
      time: .5, position: { x: -4, y: 0 }, normal: { x: -1, y: 0 }
    })
    expect(sweep(moving, { x: 2, y: 0 }, box, { x: 2, y: 0 })).toBeNull()
    expect(sweep(box, still, moving, { x: 3, y: 0 })).toEqual({
      time: 1, position: { x: 0, y: 0 }, normal: { x: 1, y: 0 }
    })
  })

  test('rounded corners use circle geometry and return a radial normal', () => {
    const ball = { x: -4, y: -3, radius: 1 }
    const hit = sweep(ball, { x: 4, y: 3 }, box)
    expect(hit.time).toBeCloseTo(.8)
    expect(hit.position.x).toBeCloseTo(-.8)
    expect(hit.position.y).toBeCloseTo(-.6)
    expect(hit.normal.x).toBeCloseTo(-.8)
    expect(hit.normal.y).toBeCloseTo(-.6)
    const reverse = sweep(box, { x: -4, y: -3 }, ball)
    expect(reverse.time).toBeCloseTo(hit.time)
    expect(reverse.normal.x).toBeCloseTo(.8)
    expect(reverse.normal.y).toBeCloseTo(.6)
    expect(sweep(ball, { x: 3.1, y: 2.1 }, box)).toBeNull()
  })

  test('a later tangent and an endpoint contact count as hits', () => {
    expect(sweep({ ...circle, x: -2, y: -1 }, { x: 6, y: 0 }, box)).toEqual({
      time: 1 / 3, position: { x: 0, y: -1 }, normal: { x: 0, y: -1 }
    })
    expect(sweep({ ...box, x: -3 }, { x: 1, y: 0 }, box)?.time).toBe(1)
    expect(sweep({ ...box, x: -3 }, { x: 0, y: 4 }, box)).toBeNull()
  })

  test('a diagonal tangent at a rounded corner survives projection roundoff', () => {
    const ball = { x: -7, y: -5, radius: Math.hypot(1, 6) }
    const hit = sweep(ball, { x: 12, y: -2 }, box)
    expect(hit.time).toBeCloseTo(.5, 12)
    expect(hit.normal.x).toBeCloseTo(-1 / ball.radius)
    expect(hit.normal.y).toBeCloseTo(-6 / ball.radius)
    expect(sweep({ ...ball, radius: ball.radius - .001 }, { x: 12, y: -2 }, box)).toBeNull()
  })

  test.each([
    [{ ...box, x: -2 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
    [{ ...box, x: -2, y: -2 }, { x: 1, y: 1 }, { x: 1, y: 0 }],
    [{ ...circle, x: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
    [{ x: -3, y: -4, radius: 5 }, { x: 3, y: 4 }, { x: 4, y: -3 }]
  ])('starting contact only counts when moving inside', (moving, inward, slide) => {
    expect(sweep(moving, inward, box)?.time).toBe(0)
    expect(sweep(moving, { x: -inward.x, y: -inward.y }, box)).toBeNull()
    expect(sweep(moving, slide, box)).toBeNull()
    expect(sweep(moving, still, box)).toBeNull()
  })

  test('starting overlap returns a deterministic surface normal even at rest', () => {
    expect(sweep(box, still, box)).toEqual({
      time: 0, position: still, normal: { x: -1, y: 0 }
    })
    expect(sweep({ ...circle, x: -.5 }, { x: -1, y: 0 }, box)?.time).toBe(0)
    expect(() => sweep(box, still, circle, { x: NaN, y: 0 })).toThrow('NaN')
  })
})
