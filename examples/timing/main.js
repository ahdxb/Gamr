import { createClock } from 'gamr/timing'

const countdown = document.querySelector('#countdown')
const ships = document.querySelector('#ships')
const status = document.querySelector('#status')
const toggle = document.querySelector('#toggle')
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
let clock
let launched
let flying
let previous

function launch() {
  launched++
  flying.push(0)
}

function reset() {
  clock = createClock({
    onSuspend: backlog => {
      toggle.textContent = 'Resume'
      status.value = `Paused with ${backlog.toFixed(1)} s queued. Resume to catch up.`
    }
  })
  clock.pause()
  launched = 0
  flying = []
  previous = undefined
  status.value = ''
  clock.after(3, () => {
    launch()
    clock.every(1, launch)
  })
  toggle.textContent = 'Start'
  display()
}

function display() {
  countdown.value = Math.max(0, 3 - clock.elapsed).toFixed(1)
  ships.value = launched
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#f6cc70'
  for (const x of flying) ctx.fillRect(x, 20, 12, 8)
}

function update(step) {
  flying = flying.map(x => x + 100 * step).filter(x => x < canvas.width)
}

function frame(now) {
  clock.advance(previous === undefined ? 0 : (now - previous) / 1000, update)
  previous = now
  display()
  requestAnimationFrame(frame)
}

toggle.addEventListener('click', () => {
  if (clock.paused) {
    clock.resume()
    previous = undefined
    status.value = ''
    toggle.textContent = 'Pause'
  } else {
    clock.pause()
    toggle.textContent = 'Resume'
  }
})
document.querySelector('#reset').addEventListener('click', reset)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !clock.paused) toggle.click()
})
reset()
requestAnimationFrame(frame)
