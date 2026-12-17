import { test, expect } from '@playwright/test'

test('soundboard requires a gesture, plays its controls and closes', async ({ page }) => {
  await page.goto('/examples/audio/')
  await expect(page.getByRole('button', { name: 'Catch' })).toBeDisabled()
  await page.getByRole('button', { name: 'Start audio' }).click()
  await expect(page.getByRole('status')).toHaveText('Ready.')
  await page.getByRole('button', { name: 'Catch' }).click()
  await page.getByRole('button', { name: 'Play music' }).click()
  await page.getByRole('button', { name: 'Pause music' }).click()
  await page.getByRole('button', { name: 'Resume music' }).click()
  await page.getByRole('checkbox', { name: 'Mute' }).check()
  await page.getByRole('button', { name: 'Stop all' }).click()
  await expect(page.getByRole('button', { name: 'Play music' })).toBeVisible()
  await page.getByRole('button', { name: 'Close audio' }).click()
  await expect(page.getByRole('status')).toHaveText('Audio is off.')
  await expect(page.getByRole('button', { name: 'Catch' })).toBeDisabled()
})

test('soundboard reports a failed asset load and can retry', async ({ page }) => {
  const wav = '**/sounds/catch.wav'
  await page.route(wav, route => route.fulfill({ status: 404 }))
  await page.goto('/examples/audio/')
  await page.getByRole('button', { name: 'Start audio' }).click()
  await expect(page.getByRole('status')).toContainText('HTTP 404')
  await expect(page.getByRole('button', { name: 'Catch' })).toBeDisabled()
  await page.unroute(wav)
  await page.getByRole('button', { name: 'Start audio' }).click()
  await expect(page.getByRole('status')).toHaveText('Ready.')
})

test('loading requires activation and disposal prevents reuse', async ({ page }) => {
  await page.goto('/tests/fixtures/imports.html')
  await page.evaluate(async () => {
    const { createAudio } = await import('/dist/audio.js')
    window.sessionAudio = createAudio()
  })
  const load = () => page.evaluate(() => {
    window.sessionAudio.load('/examples/audio/sounds/catch.wav')
  })
  await expect(load()).rejects.toThrow(/activate/)
  await page.evaluate(() => window.sessionAudio.dispose())
  await expect(load()).rejects.toThrow(/disposed/)
  await expect(page.evaluate(() => window.sessionAudio.activate())).rejects.toThrow(/disposed/)
  await page.evaluate(() => window.sessionAudio.stopAll())
})

test('real Web Audio graph mixes voices, pauses, loops and releases its resources', async ({ page }) => {
  await page.goto('/tests/fixtures/imports.html')
  await page.evaluate(async () => {
    const { createAudio } = await import('/dist/audio.js')
    const button = document.body.appendChild(document.createElement('button'))
    button.textContent = 'Activate test session'
    let context
    const nodes = []
    const gains = []
    window.AudioContext = new Proxy(window.AudioContext, {
      construct(target, args) {
        context = Reflect.construct(target, args)
        const makeSource = context.createBufferSource.bind(context)
        const makeGain = context.createGain.bind(context)
        context.createBufferSource = () => {
          const source = makeSource()
          const record = { source, disconnected: false }
          const disconnect = source.disconnect.bind(source)
          source.disconnect = () => { record.disconnected = true; disconnect() }
          nodes.push(record)
          return source
        }
        context.createGain = () => {
          const gain = makeGain()
          gains.push(gain)
          return gain
        }
        return context
      }
    })
    const audio = createAudio()
    window.getTestAudio = () => ({ audio, context, nodes, gains })
    button.onclick = () => { window.activation = audio.activate() }
  })
  expect(await page.evaluate(() => {
    const { audio, context } = window.getTestAudio()
    const buffer = new AudioBuffer({ length: 1, sampleRate: 22050 })
    let message
    try { audio.play(buffer) } catch (error) { message = error.message }
    return { active: audio.active, created: !!context, message }
  })).toEqual({ active: false, created: false, message: expect.stringContaining('Activate') })
  await page.getByRole('button', { name: 'Activate test session' }).click()
  expect(await page.evaluate(async () => {
    await window.activation
    const { audio, context, nodes, gains } = window.getTestAudio()
    const url = '/examples/audio/sounds/catch.wav'
    const load = audio.load(url)
    const cached = audio.load(url) === load
    const sound = await load
    const first = audio.play(sound)
    const second = audio.play(sound)
    const music = audio.play(sound, { bus: 'music', loop: true })
    const started = [first.state, second.state, music.state, nodes[2].source.loop]
    const deadline = performance.now() + 2500
    while ((first.state !== 'stopped' || second.state !== 'stopped') && performance.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 20))
    }
    const ended = [first.state, second.state, music.state]
    music.pause()
    const paused = [music.state, nodes[2].disconnected]
    music.resume()
    const resumed = [music.state, nodes[3].source.loop]
    audio.setVolume('master', .75)
    audio.setVolume('music', .25)
    audio.setVolume('effects', .5)
    audio.setMuted(true)
    const muted = gains.map(gain => gain.gain.value)
    audio.setMuted(false)
    const unmuted = gains.map(gain => gain.gain.value)
    audio.stopAll()
    const disposal = audio.dispose()
    const sameDisposal = audio.dispose() === disposal
    await disposal
    return {
      cached, started, ended, paused, resumed, muted, unmuted, sameDisposal,
      musicStopped: music.state, disconnected: nodes.every(node => node.disconnected),
      active: audio.active, context: context.state
    }
  })).toEqual({
    cached: true, started: ['playing', 'playing', 'playing', true],
    ended: ['stopped', 'stopped', 'playing'], paused: ['paused', true], resumed: ['playing', true],
    muted: [0, .25, .5], unmuted: [.75, .25, .5], sameDisposal: true,
    musicStopped: 'stopped', disconnected: true, active: false, context: 'closed'
  })
})
