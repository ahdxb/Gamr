import { createInput } from 'gamr/input'

const root = document.querySelector('#play')
const canvas = root.querySelector('canvas')
const context = canvas.getContext('2d')
const toggle = root.querySelector('#attach')
let controls
let previous
let x = 224
let y = 0
let verticalSpeed = 0

function attach() {
  controls = createInput(root)
  controls.bindKey('left', 'ArrowLeft')
  controls.bindKey('right', 'ArrowRight')
  controls.bindKey('jump', 'Space')
  for (const button of root.querySelectorAll('[data-pad]')) {
    controls.bindPointer(button.dataset.pad, button)
  }
}
attach()

toggle.addEventListener('click', () => {
  if (controls) {
    controls.destroy()
    controls = undefined
    toggle.textContent = 'Attach controls'
  } else {
    attach()
    root.focus()
    toggle.textContent = 'Detach controls'
  }
})

function frame(now) {
  const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, .05)
  previous = now
  controls?.update()
  const direction = Number(controls?.held('right') ?? false) - Number(controls?.held('left') ?? false)
  x = Math.max(0, Math.min(448, x + direction * 250 * dt))
  if (controls?.pressed('jump') && y === 0) verticalSpeed = 290
  verticalSpeed -= 770 * dt
  y = Math.max(0, y + verticalSpeed * dt)
  if (y === 0) verticalSpeed = 0
  context.clearRect(0, 0, 480, 180)
  context.fillStyle = '#526b89'
  context.fillRect(0, 151, 480, 3)
  context.fillStyle = '#f6cc70'
  context.fillRect(x, 118 - y, 32, 32)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
