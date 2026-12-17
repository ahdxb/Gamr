import { createAudio } from 'gamr/audio'

const start = document.querySelector('#start')
const close = document.querySelector('#close')
const status = document.querySelector('#status')
const soundControls = document.querySelector('#sounds')
const loop = document.querySelector('#loop')
const mute = document.querySelector('#mute')
const sliders = [...document.querySelectorAll('[data-volume]')]
let session
let buffers
let music

function report(error) {
  status.value = error.message
}

start.addEventListener('click', async () => {
  start.disabled = true
  status.value = 'Loading sounds…'
  const opening = createAudio()
  session = opening
  try {
    await opening.activate()
    buffers = await Promise.all(['catch', 'hit', 'loop'].map(id => opening.load(`./sounds/${id}.wav`)))
    for (const slider of sliders) opening.setVolume(slider.dataset.volume, slider.valueAsNumber)
    opening.setMuted(mute.checked)
    soundControls.disabled = false
    close.disabled = false
    status.value = 'Ready.'
  } catch (error) {
    await opening.dispose().catch(() => {})
    session = undefined
    report(error)
    start.disabled = false
  }
})

document.querySelector('#catch').onclick = () => playEffect(0)
document.querySelector('#hit').onclick = () => playEffect(1)

async function playEffect(index) {
  const playing = session
  try {
    await playing.activate()
    if (session === playing) playing.play(buffers[index])
  } catch (error) {
    if (session === playing) report(error)
  }
}
loop.addEventListener('click', async () => {
  const playing = session
  try {
    await playing.activate()
    if (session !== playing) return
    if (music?.state === 'playing') {
      music.pause()
      loop.textContent = 'Resume music'
    } else {
      if (music?.state === 'paused') music.resume()
      else music = playing.play(buffers[2], { bus: 'music', loop: true })
      loop.textContent = 'Pause music'
    }
  } catch (error) {
    if (session === playing) report(error)
  }
})

function stop() {
  session.stopAll()
  music = undefined
  loop.textContent = 'Play music'
}

document.querySelector('#stop').onclick = stop
for (const slider of sliders) {
  slider.oninput = () => session.setVolume(slider.dataset.volume, slider.valueAsNumber)
}
mute.onchange = () => session.setMuted(mute.checked)
close.addEventListener('click', async () => {
  stop()
  const closing = session
  session = undefined
  buffers = undefined
  close.disabled = true
  soundControls.disabled = true
  try {
    await closing.dispose()
    status.value = 'Audio is off.'
  } catch (error) {
    report(error)
  } finally {
    start.disabled = false
  }
})
