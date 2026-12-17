/** Two finite coordinates in game units. Vector operations return new values. */
export interface Vector {
  readonly x: number
  readonly y: number
}

// Keep validation local so this module can be used independently.
function finite(value: number, name: string) {
  if (!Number.isFinite(value)) throw new RangeError(`Expected finite ${name}, received ${value}`)
}

function bounds(min: number, max: number) {
  finite(min, 'minimum')
  finite(max, 'maximum')
  if (min > max) throw new RangeError(`Expected min <= max, received ${min} > ${max}`)
}

function point(value: Vector) {
  if (!value || typeof value !== 'object') {
    throw new TypeError(`Expected a point with x and y, received ${String(value)}`)
  }
  finite(value.x, 'x')
  finite(value.y, 'y')
}

/** Limit a number to the range from min to max, including both endpoints. */
export function clamp(value: number, min: number, max: number): number {
  finite(value, 'value')
  bounds(min, max)
  return Math.min(max, Math.max(min, value))
}

/** Wrap into a repeating range that includes min and excludes max. */
export function wrap(value: number, min: number, max: number): number {
  finite(value, 'value')
  bounds(min, max)
  const width = max - min
  if (!Number.isFinite(width) || width === 0) {
    throw new RangeError(`Expected a finite positive wrap width, received ${width}`)
  }
  if (value >= min && value < max) return value
  if (value === max) return min
  const valueRemainder = value % width
  const minRemainder = min % width
  const valueOffset = valueRemainder < 0 ? valueRemainder + width : valueRemainder
  const minOffset = minRemainder < 0 ? minRemainder + width : minRemainder
  const difference = valueOffset - minOffset
  const offset = difference < 0 ? difference + width : difference
  const wrapped = min + offset
  return wrapped >= max ? min : wrapped
}

/** Move from start to end by a fraction. Throws for amounts outside 0 to 1. */
export function lerp(start: number, end: number, amount: number): number {
  finite(start, 'start')
  finite(end, 'end')
  finite(amount, 'amount')
  if (amount < 0 || amount > 1) throw new RangeError(`Expected an amount from 0 to 1, received ${amount}`)
  return amount === 0 ? start : amount === 1 ? end : start * (1 - amount) + end * amount
}

/** Add matching coordinates, for example to move a position by a displacement. */
export function add(a: Vector, b: Vector): Vector {
  point(a)
  point(b)
  return { x: a.x + b.x, y: a.y + b.y }
}

/** Return a minus b, the displacement from b to a. */
export function subtract(a: Vector, b: Vector): Vector {
  point(a)
  point(b)
  return { x: a.x - b.x, y: a.y - b.y }
}

/** Multiply both coordinates by the same factor. */
export function scale(vector: Vector, factor: number): Vector {
  point(vector)
  finite(factor, 'scale factor')
  return { x: vector.x * factor, y: vector.y * factor }
}

/** Find the straight-line distance from the origin. */
export function length(vector: Vector): number {
  point(vector)
  return Math.hypot(vector.x, vector.y)
}

/** Keep the direction and set the length to 1. A zero vector stays zero. */
export function normalize(vector: Vector): Vector {
  point(vector)
  const largest = Math.max(Math.abs(vector.x), Math.abs(vector.y))
  if (largest === 0) return { x: 0, y: 0 }
  const x = vector.x / largest
  const y = vector.y / largest
  const size = Math.hypot(x, y)
  return { x: x / size, y: y / size }
}

/** Find the straight-line distance between two points in game units. */
export function distance(a: Vector, b: Vector): number {
  const offset = subtract(b, a)
  return Math.hypot(offset.x, offset.y)
}

/** Angle from a to b in radians, or 0 for coincident points. */
export function direction(a: Vector, b: Vector): number {
  const offset = subtract(b, a)
  return offset.x === 0 && offset.y === 0 ? 0 : Math.atan2(offset.y, offset.x)
}

/** Travel at most maxDistance game units without passing the target. */
export function moveTowards(position: Vector, target: Vector, maxDistance: number): Vector {
  point(position)
  point(target)
  finite(maxDistance, 'maximum distance')
  if (maxDistance < 0) throw new RangeError(`Expected non-negative maximum distance, received ${maxDistance}`)

  let x = target.x - position.x
  let y = target.y - position.y
  let travel = maxDistance
  if (!Number.isFinite(Math.hypot(x, y))) {
    // Scale down first when the displacement or its length would overflow.
    x = target.x / 4 - position.x / 4
    y = target.y / 4 - position.y / 4
    travel /= 4
  }
  const size = Math.hypot(x, y)
  if (travel >= size) return { x: target.x, y: target.y }
  return {
    x: position.x + (x / size) * maxDistance,
    y: position.y + (y / size) * maxDistance
  }
}

/** All four methods draw from the same repeatable sequence. */
export interface Random {
  /** Draw a number including min but excluding max. */
  float(min: number, max: number): number
  /** Draw an integer between two safe integers, including both endpoints. */
  int(min: number, max: number): number
  /** Choose an item from a non-empty array. */
  pick<T>(items: readonly T[]): T
  /** Return true with the given probability, from 0 (never) to 1 (always). */
  chance(probability: number): boolean
}

/** Use an integer seed from 0 to 4,294,967,295 to replay a sequence. Omit it for a random seed. */
export function createRandom(seed = Math.floor(Math.random() * 0x100000000)): Random {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError(`Expected a 32-bit unsigned integer seed, received ${seed}`)
  }
  let state = seed
  function next() {
    // Mulberry32 uses a 32-bit state and an integer mixer.
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000
  }

  return {
    float(min, max) {
      bounds(min, max)
      if (min === max) throw new RangeError(`Expected min < max, received ${min} and ${max}`)
      const amount = next()
      const value = min * (1 - amount) + max * amount
      // For very narrow ranges a rounded result can land on the excluded endpoint.
      return value >= max ? min : Math.max(min, value)
    },
    int(min, max) {
      if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
        throw new RangeError(`Expected ordered safe integer bounds, received ${min} and ${max}`)
      }
      const size = BigInt(max) - BigInt(min) + 1n
      if (size <= 0x100000000n) return min + Math.floor(next() * Number(size))
      const bits = BigInt(next() * 0x100000000) * 0x100000000n + BigInt(next() * 0x100000000)
      return Number(BigInt(min) + (bits * size >> 64n))
    },
    pick(items) {
      if (!Array.isArray(items) || items.length === 0) {
        throw new TypeError('Expected a non-empty array to pick from')
      }
      return items[Math.floor(next() * items.length)]
    },
    chance(probability) {
      finite(probability, 'probability')
      if (probability < 0 || probability > 1) {
        throw new RangeError(`Expected a probability from 0 to 1, received ${probability}`)
      }
      return next() < probability
    }
  }
}
