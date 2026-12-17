import { test, expect } from '@playwright/test'

test('the static site runs under the GitHub Pages project path', async ({ page, baseURL }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if ((!response.ok() && response.status() !== 304) || !response.url().startsWith(baseURL)) {
      errors.push(response.status() + ' ' + response.url())
    }
  })
  await page.goto('./')
  for (const demo of ['timing', 'input', 'maths', 'collision', 'audio', 'game']) {
    await page.locator(`a[href="./examples/${demo}/"]`).click()
    await expect(page).toHaveURL(baseURL + 'examples/' + demo + '/')
    await page.waitForLoadState('load')
    if (demo === 'timing') {
      await page.getByText('Start', { exact: true }).click()
      await expect(page.locator('#countdown')).not.toHaveText('3.0')
    } else if (demo === 'input') {
      await page.locator('#attach').click()
      await expect(page.locator('#attach')).toHaveText('Attach controls')
    } else if (demo === 'maths') {
      await expect(page.getByLabel('Spawn positions')).toContainText('(')
    } else if (demo === 'collision') {
      await page.locator('#preview-sweep').check()
      await expect(page.locator('#sweep-result')).toContainText('23.1%')
    } else if (demo === 'audio') {
      await page.locator('#start').click()
      await expect(page.locator('#status')).toHaveText('Ready.')
    } else {
      const loaded = page.waitForResponse(response => response.url().endsWith('/sounds/hit.wav'))
      await page.locator('[data-start]').click()
      expect((await loaded).ok()).toBe(true)
      await expect(page.locator('[data-score]')).toHaveText('1')
    }
    await page.locator('a[href="../../"]').click()
    await expect(page).toHaveURL(baseURL)
  }
  await page.getByText('Credits').click()
  await expect(page.locator('body')).toContainText('MIT License')
  expect(errors).toEqual([])
})
