/** Two finite coordinates in game units. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** An axis-aligned box with a top-left origin and positive width and height. */
export interface Rectangle extends Point {
  readonly width: number
  readonly height: number
}

/** A circle with its center at (x, y) and a positive radius. */
export interface Circle extends Point {
  readonly radius: number
}

/** Either shape can be tested against either kind of target. */
export type Shape = Rectangle | Circle

// Keep validation local so this module can be used independently.
function finite(value: number, name: string) {
  if (!Number.isFinite(value)) throw new RangeError(`Expected finite ${name}, received ${value}`)
}

function point(value: Point) {
  if (!value || typeof value !== 'object') {
    throw new TypeError(`Expected an object with x and y, received ${String(value)}`)
  }
  finite(value.x, 'x')
  finite(value.y, 'y')
}

function dimension(value: number, name: string) {
  finite(value, name)
  if (value <= 0) throw new RangeError(`Expected positive ${name}, received ${value}`)
}

function shape(value: Shape) {
  point(value)
  if ('radius' in value) {
    if ('width' in value || 'height' in value) {
      throw new TypeError('Expected either rectangle dimensions or a radius, received both')
    }
    dimension(value.radius, 'radius')
  } else {
    dimension(value.width, 'width')
    dimension(value.height, 'height')
    const right = value.x + value.width
    const bottom = value.y + value.height
    finite(right, 'right edge')
    finite(bottom, 'bottom edge')
    if (right <= value.x || bottom <= value.y) {
      throw new RangeError(`Rectangle dimensions ${value.width} × ${value.height} are too small at (${value.x}, ${value.y})`)
    }
  }
}

/** Test a point against a shape, including its boundary. */
export function contains(area: Shape, target: Point): boolean {
  shape(area)
  point(target)
  if ('radius' in area) return Math.hypot(target.x - area.x, target.y - area.y) <= area.radius
  return target.x >= area.x && target.x <= area.x + area.width
    && target.y >= area.y && target.y <= area.y + area.height
}

function circleRectangleGap(circle: Circle, rectangle: Rectangle) {
  const nearestX = Math.min(rectangle.x + rectangle.width, Math.max(rectangle.x, circle.x))
  const nearestY = Math.min(rectangle.y + rectangle.height, Math.max(rectangle.y, circle.y))
  return Math.hypot(circle.x - nearestX, circle.y - nearestY) - circle.radius
}

function gap(a: Shape, b: Shape) {
  shape(a)
  shape(b)
  if ('radius' in a) {
    if (!('radius' in b)) return circleRectangleGap(a, b)
    const scale = Math.max(a.radius, b.radius)
    const radii = a.radius + b.radius
    const distance = Math.hypot(a.x - b.x, a.y - b.y)
    if (Number.isFinite(radii) && Number.isFinite(distance)) return distance - radii
    return Math.hypot(a.x / scale - b.x / scale, a.y / scale - b.y / scale)
      - (a.radius / scale + b.radius / scale)
  }
  if ('radius' in b) return circleRectangleGap(b, a)
  return Math.max(
    a.x - (b.x + b.width), b.x - (a.x + a.width),
    a.y - (b.y + b.height), b.y - (a.y + a.height)
  )
}

/** Test for positive overlap. A shared edge or tangent point alone returns false. */
export function overlaps(a: Shape, b: Shape): boolean {
  return gap(a, b) < 0
}

/** Test for either positive overlap or contact at the boundary. */
export function contacts(a: Shape, b: Shape): boolean {
  return gap(a, b) <= 0
}

/** First contact along the path. Starting overlap gives a hit at time zero. */
export interface SweepHit {
  /** Fraction of the supplied movement, from 0 to 1. */
  readonly time: number
  /** Moving shape’s origin at impact in world coordinates. */
  readonly position: Point
  /** Unit vector pointing away from the surface that was hit. */
  readonly normal: Point
}

/** Return the first hit or null. Supply straight-line displacements over the same step. The target is stationary by default. */
export function sweep(
  moving: Shape, movement: Point, target: Shape, targetMovement: Point = { x: 0, y: 0 }
): SweepHit | null {
  shape(moving)
  shape(target)
  point(movement)
  point(targetMovement)

  // Follow the moving origin in the target's frame. Expanding the target by
  // the moving shape reduces every pairing to a point versus a rounded box.
  const x = moving.x - target.x
  const y = moving.y - target.y
  const dx = movement.x - targetMovement.x
  const dy = movement.y - targetMovement.y
  const left = 'width' in moving ? -moving.width : 0
  const top = 'height' in moving ? -moving.height : 0
  const right = 'width' in target ? target.width : 0
  const bottom = 'height' in target ? target.height : 0
  const radius = ('radius' in moving ? moving.radius : 0) + ('radius' in target ? target.radius : 0)
  const speed = Math.hypot(dx, dy)
  finite(x, 'relative x')
  finite(y, 'relative y')
  finite(speed, 'relative travel distance')
  finite(Math.max(right, -left, bottom, -top) + radius, 'expanded extent')

  function hit(time: number, nx: number, ny: number): SweepHit {
    const position = { x: moving.x + movement.x * time, y: moving.y + movement.y * time }
    point(position)
    return { time, position, normal: { x: nx || 0, y: ny || 0 } }
  }

  const faces = [
    { offset: x - left, nx: -1, ny: 0 },
    { offset: right - x, nx: 1, ny: 0 },
    { offset: y - top, nx: 0, ny: -1 },
    { offset: bottom - y, nx: 0, ny: 1 }
  ]
  const nearestX = Math.min(right, Math.max(left, x))
  const nearestY = Math.min(bottom, Math.max(top, y))
  const separation = Math.hypot(x - nearestX, y - nearestY)

  if (separation === 0) {
    const nearest = faces.reduce((a, b) => a.offset <= b.offset ? a : b)
    // At a sharp corner we must enter across both faces to go inside.
    const enters = faces.every(face => face.offset !== 0 || dx * face.nx + dy * face.ny < 0)
    return radius > 0 || nearest.offset > 0 || enters ? hit(0, nearest.nx, nearest.ny) : null
  }
  if (separation <= radius) {
    const nx = (x - nearestX) / separation
    const ny = (y - nearestY) / separation
    return separation < radius || (dx / speed) * nx + (dy / speed) * ny < 0 ? hit(0, nx, ny) : null
  }
  if (speed === 0) return null

  // Projection may round a tangent or endpoint a few ULPs past its boundary.
  const tolerance = 4 * Number.EPSILON
  let first: { time: number; nx: number; ny: number } | undefined
  function consider(time: number, nx: number, ny: number) {
    if (!(time > 0 && time <= 1 + tolerance)) return
    const fraction = Math.min(time, 1)
    if (!first || fraction < first.time) first = { time: fraction, nx, ny }
  }

  // Only test faces the movement is approaching, then check the hit lies
  // along their straight section. The corners fill the remaining rounded arcs.
  for (const { offset, nx, ny } of faces) {
    const toward = -(nx * dx + ny * dy)
    if (toward <= 0) continue
    const time = -(offset + radius) / toward
    if (time <= 0 || time > 1 + tolerance) continue
    const along = nx ? y + dy * time : x + dx * time
    if (nx ? along >= top && along <= bottom : along >= left && along <= right) consider(time, nx, ny)
  }

  if (radius > 0) {
    const ux = dx / speed
    const uy = dy / speed
    for (const [cx, sideX] of [[left, -1], [right, 1]]) {
      for (const [cy, sideY] of [[top, -1], [bottom, 1]]) {
        const ox = x - cx
        const oy = y - cy
        // Project onto the travel line to find the first point on the circle.
        const along = -(ox * ux + oy * uy)
        let across = (oy * ux - ox * uy) / radius
        if (along <= 0 || Math.abs(across) > 1 + tolerance) continue
        if (Math.abs(Math.abs(across) - 1) <= tolerance) across = Math.sign(across)
        const chord = Math.sqrt((1 - across) * (1 + across))
        const nx = -ux * chord - uy * across
        const ny = -uy * chord + ux * across
        if (nx * sideX >= 0 && ny * sideY >= 0) {
          consider((along - chord * radius) / speed, nx, ny)
        }
      }
    }
  }

  return first ? hit(first.time, first.nx, first.ny) : null
}
