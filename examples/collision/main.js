import { contacts, overlaps, sweep } from 'gamr/collision'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const shape = document.querySelector('#shape')
const x = document.querySelector('#x')
const y = document.querySelector('#y')
const result = document.querySelector('#result')
const sweepResult = document.querySelector('#sweep-result')
const previewSweep = document.querySelector('#preview-sweep')
const wall = { x: 185, y: 78, width: 110, height: 85 }
let pointer

function draw() {
  const circle = shape.value === 'Circle'
  const moving = { x: x.valueAsNumber, y: y.valueAsNumber }
  const piece = circle ? { ...moving, radius: 25 } : { ...moving, width: 50, height: 50 }
  ctx.clearRect(0, 0, 480, 240)
  ctx.fillStyle = '#70bded80'
  ctx.strokeStyle = '#87d6ff'
  ctx.fillRect(wall.x, wall.y, wall.width, wall.height)
  ctx.strokeRect(wall.x, wall.y, wall.width, wall.height)
  ctx.fillStyle = '#f6cc7080'
  ctx.strokeStyle = '#f6cc70'
  ctx.beginPath()
  if (circle) ctx.arc(piece.x, piece.y, piece.radius, 0, 2 * Math.PI)
  else ctx.rect(piece.x, piece.y, piece.width, piece.height)
  ctx.fill()
  ctx.stroke()
  if (previewSweep.checked) {
    const hit = sweep(piece, { x: 260, y: 0 }, wall)
    sweepResult.value = hit ? `First hit at ${(hit.time * 100).toFixed(1)}% of travel` : 'No hit'
    if (hit) {
      ctx.strokeStyle = '#fff'
      ctx.beginPath()
      if (circle) ctx.arc(hit.position.x, hit.position.y, piece.radius, 0, 2 * Math.PI)
      else ctx.rect(hit.position.x, hit.position.y, piece.width, piece.height)
      ctx.stroke()
    }
  } else sweepResult.value = ''
  result.value = overlaps(wall, piece) ? 'Overlap' : contacts(wall, piece) ? 'Touching only' : 'Separate'
}
function move(nextX, nextY) {
  x.value = nextX
  y.value = nextY
  draw()
}
function moveToPointer(event) {
  const box = canvas.getBoundingClientRect()
  move((event.clientX - box.left) * 480 / box.width, (event.clientY - box.top) * 240 / box.height)
}
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointer !== undefined) return
  pointer = event.pointerId
  canvas.setPointerCapture(pointer)
  moveToPointer(event)
})
canvas.addEventListener('pointermove', event => {
  if (pointer === event.pointerId) moveToPointer(event)
})
canvas.addEventListener('lostpointercapture', () => { pointer = undefined })
for (const control of [shape, x, y, previewSweep]) control.addEventListener('input', draw)
document.querySelector('#edge').addEventListener('click', () => {
  move(wall.x - (shape.value === 'Circle' ? 25 : 50), 100)
})
document.querySelector('#corner').addEventListener('click', () => {
  // A 15–20–25 triangle places the circle exactly one radius from the corner.
  if (shape.value === 'Circle') move(wall.x - 15, wall.y - 20)
  else move(wall.x - 50, wall.y - 50)
})
draw()
