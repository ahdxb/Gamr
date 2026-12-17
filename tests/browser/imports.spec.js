import { test, expect } from '@playwright/test'

for (const name of ['Timing', 'Input', 'Maths', 'Collision', 'Audio']) {
  test(`${name} loads alone and starts no browser work`, async ({ page }) => {
    const modules = []
    page.on('request', request => {
      const path = new URL(request.url()).pathname
      if (path.startsWith('/dist/')) modules.push(path)
    })
    await page.goto('/tests/fixtures/imports.html')
    const button = page.getByRole('button', { name: new RegExp(name) })
    await expect(button).toBeVisible()
    expect(modules).toEqual([])

    // Begin recording after the page and development server have started.
    await page.evaluate(() => {
      window.activity = []
      const watch = (owner, key) => {
        const original = owner[key]
        owner[key] = function (...args) {
          window.activity.push(key)
          return original.apply(this, args)
        }
      }
      watch(EventTarget.prototype, 'addEventListener')
      for (const key of ['setTimeout', 'setInterval', 'requestAnimationFrame']) {
        watch(window, key)
      }
      window.AudioContext = new Proxy(window.AudioContext, {
        construct(target, args) {
          window.activity.push('AudioContext')
          return Reflect.construct(target, args)
        }
      })
    })
    await button.click()
    await expect(button).toContainText('Loaded')
    expect(modules).toEqual([`/dist/${name.toLowerCase()}.js`])
    expect(await page.evaluate(() => window.activity)).toEqual([])
  })
}
