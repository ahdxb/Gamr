import { test, expect, devices } from '@playwright/test'

test('catches score, Escape pauses, and restarting reuses controls and stops previous effects', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    const add = EventTarget.prototype.addEventListener
    window.gameListeners = []
    EventTarget.prototype.addEventListener = function (type, ...args) {
      if (this instanceof HTMLElement && this.closest('.cabinet')) window.gameListeners.push(type)
      return add.call(this, type, ...args)
    }
    window.audioStats = { contexts: 0, starts: 0, stops: 0 }
    window.AudioContext = new Proxy(window.AudioContext, {
      construct(target, args) {
        window.audioStats.contexts++
        const context = Reflect.construct(target, args)
        const create = context.createBufferSource.bind(context)
        context.createBufferSource = () => {
          const source = create()
          for (const [name, stat] of [['start', 'starts'], ['stop', 'stops']]) {
            const original = source[name].bind(source)
          source[name] = (...params) => {
            window.audioStats[stat]++
            // Keep the test voice pending so restart exercises stopping it.
            if (name === 'start') params[0] += 5
            return original(...params)
          }
          }
          return source
        }
        return context
      }
    })
  })
  await page.goto('/examples/game/')
  const score = page.locator('[data-score]')
  const listeners = await page.evaluate(() => window.gameListeners.length)
  const loaded = page.waitForResponse(response => response.url().endsWith('/sounds/hit.wav'))
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await loaded
  await page.clock.runFor(3250)
  await expect(score).toHaveText('1')
  await expect.poll(() => page.evaluate(() => window.audioStats.starts)).toBe(1)
  await page.getByRole('button', { name: 'Restart' }).click()
  await expect(score).toHaveText('0')
  expect(await page.evaluate(() => window.audioStats)).toEqual({ contexts: 1, starts: 1, stops: 1 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.clock.runFor(3500)
  await expect(score).toHaveText('0')
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.clock.runFor(3250)
  await expect(score).toHaveText('1')
  expect(await page.evaluate(() => window.gameListeners.length)).toBe(listeners)
  expect(await page.evaluate(() => window.audioStats.contexts)).toBe(1)
})

test('two boards coexist and removing one leaves the other playable', async ({ page }) => {
  await page.clock.install()
  await page.goto('/examples/game/')
  await page.evaluate(async () => {
    const { mountGame } = await import('/examples/game/game.js')
    const container = document.querySelector('#boards')
    window.secondGame = mountGame(container, document.querySelector('#game-template'))
  })
  const first = page.locator('.cabinet').first()
  const second = page.locator('.cabinet').last()
  await first.getByRole('button', { name: 'Play', exact: true }).click()
  await page.clock.runFor(3250)
  await expect(first.locator('[data-score]')).toHaveText('1')
  await expect(second.locator('[data-score]')).toHaveText('0')
  await second.getByRole('button', { name: 'Play', exact: true }).click()
  await second.getByRole('button', { name: 'Pause' }).click()
  await expect(second.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await expect(first.getByRole('button', { name: 'Pause' })).toBeEnabled()
  await page.evaluate(() => window.secondGame.destroy())
  await expect(page.locator('.cabinet')).toHaveCount(1)
  await first.getByRole('button', { name: 'Restart' }).click()
  await page.clock.runFor(3250)
  await expect(first.locator('[data-score]')).toHaveText('1')
})

test('debris drains the hull, ends the run and permits replay', async ({ page }) => {
  await page.clock.install()
  await page.goto('/examples/game/')
  const hull = page.locator('[data-hull]')
  async function steer(key, duration) {
    await page.keyboard.down(key)
    await page.clock.runFor(duration)
    await page.keyboard.up(key)
  }

  await page.getByRole('button', { name: 'Play', exact: true }).click()
  // Steer into three known hazards from the game's fixed seed.
  await steer('ArrowRight', 345)
  await page.clock.runFor(6360)
  await expect(hull).toHaveText('2')
  await steer('ArrowRight', 132)
  await page.clock.runFor(1790)
  await expect(hull).toHaveText('1')
  await steer('ArrowLeft', 345)
  await page.clock.runFor(240)
  await expect(hull).toHaveText('0')
  await expect(page.getByRole('heading', { name: 'Run complete' })).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(hull).toHaveText('3')
  await expect(page.getByRole('button', { name: 'Pause' })).toBeEnabled()
})

test.describe('mobile Chrome emulation', () => {
  const { defaultBrowserType, ...phone } = devices['iPhone 13']
  test.use(phone)
  test('small touch viewport fits the game and supports tapping play, movement and pause', async ({ page }) => {
    await page.clock.install()
    await page.goto('/examples/game/')
    await page.getByRole('button', { name: 'Play', exact: true }).tap()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeEnabled()
    const before = await page.locator('canvas').evaluate(canvas => canvas.toDataURL())
    const session = await page.context().newCDPSession(page)
    for (const direction of ['left', 'right']) {
      const pad = page.getByRole('button', { name: 'Move ' + direction })
      await expect(pad).toHaveCSS('user-select', 'none')
      const box = await pad.boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }]
      })
      await page.clock.runFor(750)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      expect(await page.evaluate(() => window.getSelection().toString())).toBe('')
    }
    const after = await page.locator('canvas').evaluate(canvas => canvas.toDataURL())
    expect(after).not.toBe(before)
    await page.getByRole('button', { name: 'Pause' }).tap()
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test('landscape puts the play and direction buttons in view together', async ({ page }) => {
    await page.setViewportSize({ width: 750, height: 340 })
    await page.goto('/examples/game/')
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Move left' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Move right' })).toBeInViewport({ ratio: 1 })
  })
})
