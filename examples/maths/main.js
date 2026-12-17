import { createRandom, moveTowards } from 'gamr/maths'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const form = document.querySelector('form')
const output = document.querySelector('output')
let positions = []
let index = 0
let player
let target
let previous

function reset() {
  const random = createRandom(form.querySelector('input').valueAsNumber)
  positions = Array.from({ length: 5 }, () => ({
    x: random.int(25, 454),
    y: random.int(25, 214)
  }))
  output.value = positions.map(({ x, y }) => `(${x}, ${y})`).join('  ')
  index = 0
  target = positions[index]
  player = { x: 240, y: 120 }
}
form.addEventListener('submit', event => { event.preventDefault(); reset() })
document.querySelector('#next').addEventListener('click', () => {
  index = (index + 1) % positions.length
  target = positions[index]
})
canvas.addEventListener('pointerdown', event => {
  const box = canvas.getBoundingClientRect()
  target = { x: (event.clientX - box.left) * 480 / box.width, y: (event.clientY - box.top) * 240 / box.height }
})
function drawPoint(point, size, color) {
  ctx.fillStyle = color
  ctx.fillRect(point.x - size / 2, point.y - size / 2, size, size)
}
function frame(now) {
  const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, .05)
  previous = now
  player = moveTowards(player, target, 160 * dt)
  ctx.clearRect(0, 0, 480, 240)
  for (const point of positions) drawPoint(point, 7, '#6380a3')
  drawPoint(target, 13, '#81e7cb')
  drawPoint(player, 10, '#f6cc70')
  requestAnimationFrame(frame)
}
reset()
requestAnimationFrame(frame)
