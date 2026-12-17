import { createAudio } from 'gamr/audio'
import { sweep } from 'gamr/collision'
import { createInput } from 'gamr/input'
import { clamp, createRandom } from 'gamr/maths'
import { createClock } from 'gamr/timing'

const width = 320
const height = 256
const deck = 238

export function mountGame(container, template) {
  const board = template.content.firstElementChild.cloneNode(true)
  container.append(board)
  const find = selector => board.querySelector(selector)
  const canvas = find('canvas')
  const ctx = canvas.getContext('2d')
  const field = find('.field')
  const overlay = find('.overlay')
  const start = find('[data-start]')
  const pause = find('[data-pause]')
  const restart = find('[data-restart]')
  const mute = find('[data-mute]')
  const scoreDisplay = find('[data-score]')
  const bestDisplay = find('[data-best]')
  const hullDisplay = find('[data-hull]')
  const audioStatus = find('[data-audio]')
  const input = createInput(board)
  for (const [action, code] of [
    ['left', 'ArrowLeft'], ['left', 'KeyA'], ['right', 'ArrowRight'], ['right', 'KeyD']
  ]) input.bindKey(action, code)
  for (const pad of board.querySelectorAll('[data-pad]')) input.bindPointer(pad.dataset.pad, pad)

  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  const audio = createAudio()
  audio.setVolume('effects', .7)
  let sounds
  let muted = false
  let destroyed = false
  let mode = 'ready'
  let frameId
  let previous
  let clock
  const player = { x: 147, y: 214, width: 26, height: 14 }
  let falling = []
  let score = 0
  let hull = 3
  let best = 0
  let flashUntil = 0

  const sky = createRandom(402)
  const stars = Array.from({ length: 70 }, () => ({
    x: sky.int(0, width - 1), y: sky.int(0, deck - 1), size: sky.chance(.16) ? 2 : 1
  }))

  function showMode(next) {
    mode = next
    overlay.hidden = mode === 'running'
    pause.disabled = mode !== 'running'
    restart.disabled = mode === 'ready'
    if (mode === 'running') return
    const [heading, summary, button] = {
      ready: ['Ready to launch?', 'Three hits end the run.', 'Play'],
      paused: ['Paused', 'Pick up where you left off.', 'Resume'],
      over: ['Run complete', `You salvaged ${score} ${score === 1 ? 'star' : 'stars'}.`, 'Play again']
    }[mode]
    find('[data-heading]').textContent = heading
    find('[data-summary]').textContent = summary
    start.textContent = button
  }

  function updateHud() {
    scoreDisplay.value = score
    bestDisplay.value = best
    hullDisplay.value = hull
  }

  async function enableAudio() {
    try {
      await audio.activate()
      const buffers = await Promise.all(['catch', 'hit'].map(id =>
        audio.load(new URL(`../audio/sounds/${id}.wav`, import.meta.url).href)
      ))
      if (destroyed) return
      sounds = buffers
      audioStatus.hidden = true
    } catch {
      if (destroyed) return
      audioStatus.textContent = 'Sound unavailable. You can still play.'
      audioStatus.hidden = false
    }
  }

  function playSound(index) {
    if (sounds && audio.active && !muted) audio.play(sounds[index])
  }

  function run() {
    clock.resume()
    previous = undefined
    showMode('running')
    field.focus({ preventScroll: true })
    frameId = requestAnimationFrame(frame)
  }

  function newRun() {
    if (frameId !== undefined) cancelAnimationFrame(frameId)
    audio.stopAll()
    void enableAudio()
    player.x = 147
    score = 0
    hull = 3
    flashUntil = 0
    falling = []
    clock = createClock({
      onSuspend: backlog => {
        halt('paused')
        find('[data-summary]').textContent = `Paused with ${backlog.toFixed(1)} s queued. Resume to catch up.`
      }
    })
    const random = createRandom(42)
    let wave = 0
    clock.every(.53, () => {
      const x = random.float(15, width - 15)
      const debris = wave > 1 && random.chance(.38)
      falling.push({ x: wave === 0 ? 160 : x, y: -11, radius: debris ? 8 : 7, debris })
      wave++
    })
    updateHud()
    draw()
    run()
  }

  function halt(next) {
    if (mode !== 'running') return
    if (frameId !== undefined) cancelAnimationFrame(frameId)
    frameId = undefined
    clock.pause()
    audio.stopAll()
    showMode(next)
    if (!document.hidden) start.focus({ preventScroll: true })
  }

  function update(dt) {
    if (mode !== 'running') return
    input.update()
    const movement = Number(input.held('right')) - Number(input.held('left'))
    const nextX = clamp(player.x + movement * 205 * dt, 3, width - player.width - 3)
    const shipTravel = { x: nextX - player.x, y: 0 }
    const shipStart = { ...player }
    player.x = nextX
    const speed = 80 + Math.min(104, clock.elapsed * 2.5)
    const remaining = []
    const travel = { x: 0, y: speed * dt }
    for (const piece of falling) {
      const hit = sweep(piece, travel, shipStart, shipTravel)
      piece.y += travel.y
      if (hit) {
        if (piece.debris) {
          hull--
          flashUntil = clock.elapsed + .2
          updateHud()
          if (!hull) {
            falling = remaining
            halt('over')
            playSound(1)
            return
          }
          playSound(1)
        } else {
          score++
          best = Math.max(score, best)
          updateHud()
          playSound(0)
        }
      } else if (piece.y - piece.radius < deck) remaining.push(piece)
    }
    falling = remaining
  }

  function draw() {
    const gradient = ctx.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#10182c')
    gradient.addColorStop(1, '#203957')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    for (const star of stars) {
      ctx.fillStyle = star.size === 2 ? '#b3c8ed' : '#607594'
      ctx.fillRect(star.x, star.y, star.size, star.size)
    }
    ctx.fillStyle = '#354f6e'
    ctx.fillRect(0, deck, width, 2)
    ctx.fillStyle = '#10192b'
    ctx.fillRect(0, deck + 2, width, height - deck - 2)
    ctx.fillStyle = '#395370'
    for (let x = 9; x < width; x += 32) ctx.fillRect(x, 247, 13, 2)

    for (const piece of falling) {
      const x = Math.round(piece.x)
      const y = Math.round(piece.y)
      if (piece.debris) {
        ctx.fillStyle = '#fc737e'
        ctx.fillRect(x - 7, y - 5, 14, 10)
        ctx.fillRect(x - 4, y - 8, 8, 16)
        ctx.fillStyle = '#632d48'
        ctx.fillRect(x - 3, y - 2, 7, 4)
      } else {
        ctx.fillStyle = '#ffce72'
        ctx.fillRect(x - 2, y - 7, 4, 14)
        ctx.fillRect(x - 7, y - 2, 14, 4)
        ctx.fillStyle = '#fff3cc'
        ctx.fillRect(x - 2, y - 2, 4, 4)
      }
    }
    const x = Math.round(player.x)
    ctx.fillStyle = clock?.elapsed < flashUntil ? '#ff8991' : '#76e5cf'
    ctx.fillRect(x, player.y + 6, 26, 8)
    ctx.fillRect(x + 5, player.y + 2, 16, 7)
    ctx.fillStyle = '#e1fff9'
    ctx.fillRect(x + 9, player.y, 8, 5)
    ctx.fillStyle = '#0b4d5b'
    ctx.fillRect(x + 9, player.y + 9, 8, 3)
  }

  function frame(now) {
    frameId = undefined
    if (mode !== 'running') return
    clock.advance(previous === undefined ? 0 : (now - previous) / 1000, update)
    previous = now
    draw()
    if (mode === 'running') frameId = requestAnimationFrame(frame)
  }

  start.addEventListener('click', () => {
    if (mode === 'paused') {
      void enableAudio()
      run()
    } else newRun()
  }, options)
  pause.addEventListener('click', () => halt('paused'), options)
  restart.addEventListener('click', newRun, options)
  mute.addEventListener('click', () => {
    muted = !muted
    audio.setMuted(muted)
    mute.setAttribute('aria-pressed', String(muted))
    mute.textContent = muted ? 'Unmute' : 'Mute'
    if (!muted && mode === 'running') void enableAudio()
  }, options)
  board.addEventListener('keydown', event => {
    if (event.code === 'Escape' && mode === 'running') halt('paused')
  }, options)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) halt('paused')
  }, options)
  draw()
  return {
    destroy() {
      if (destroyed) return
      destroyed = true
      if (frameId !== undefined) cancelAnimationFrame(frameId)
      input.destroy()
      listeners.abort()
      board.remove()
      return audio.dispose()
    }
  }
}
