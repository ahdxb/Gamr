import { test, expect } from '@playwright/test'

test('launch countdown can start, pause, resume and reset', async ({ page }) => {
  await page.clock.install()
  await page.goto('/examples/timing/')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.runFor(900)
  await page.getByRole('button', { name: 'Pause' }).click()
  const reading = await page.locator('#countdown').textContent()
  await page.clock.runFor(4000)
  await expect(page.locator('#countdown')).toHaveText(reading)
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.clock.runFor(4100)
  expect(Number(await page.locator('#ships').textContent())).toBeGreaterThanOrEqual(2)
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.locator('#countdown')).toHaveText('3.0')
  await expect(page.locator('#ships')).toHaveText('0')
})

test('launch example reports queued time and resumes catch-up', async ({ page }) => {
  await page.clock.install()
  await page.goto('/examples/timing/')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.runFor(100)
  await page.clock.fastForward(12000)
  await expect(page.locator('#status')).toHaveText(/Paused with 12\.\d s queued/)
  await expect(page.locator('#ships')).toHaveText('0')
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.clock.runFor(2400)
  await expect(page.locator('#status')).toBeEmpty()
  expect(Number(await page.locator('#ships').textContent())).toBeGreaterThan(5)
})

test('maths example reproduces spawn positions after resetting the seed', async ({ page }) => {
  await page.goto('/examples/maths/')
  await expect(page.getByLabel('Spawn positions')).toContainText('(')
  const initial = await page.getByLabel('Spawn positions').textContent()
  await page.getByLabel('Seed').fill('7')
  await page.getByRole('button', { name: 'Reset spawns' }).click()
  await expect(page.getByLabel('Spawn positions')).not.toHaveText(initial)
  await page.getByLabel('Seed').fill('42')
  await page.getByRole('button', { name: 'Reset spawns' }).click()
  await expect(page.getByLabel('Spawn positions')).toHaveText(initial)
  await page.getByRole('button', { name: 'Next target' }).click()
  await page.locator('canvas').click()
})

test('shape inspector shows separation, tangent corners and positive overlap', async ({ page }) => {
  await page.goto('/examples/collision/')
  await expect(page.locator('#result')).toHaveText('Separate')
  for (const shape of ['Rectangle', 'Circle']) {
    await page.getByLabel('Shape', { exact: true }).selectOption(shape)
    await page.getByRole('button', { name: 'Touch edge' }).click()
    await expect(page.locator('#result')).toHaveText('Touching only')
    await page.getByRole('button', { name: 'Touch corner' }).click()
    await expect(page.locator('#result')).toHaveText('Touching only')
    for (const [selector, value] of [['#x', '220'], ['#y', '105']]) {
      await page.locator(selector).evaluate((input, next) => {
        input.value = next
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    }
    await expect(page.locator('#result')).toHaveText('Overlap')
  }
})

test('shape inspector previews the first hit during a sweep', async ({ page }) => {
  await page.goto('/examples/collision/')
  await page.getByRole('checkbox', { name: 'Test a sweep 260 pixels to the right' }).check()
  await expect(page.locator('#sweep-result')).toHaveText('First hit at 23.1% of travel')
  await page.getByRole('button', { name: 'Touch edge' }).click()
  await expect(page.locator('#sweep-result')).toHaveText('First hit at 0.0% of travel')
})
