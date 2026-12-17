import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/examples/input/')
  await page.evaluate(async () => {
    const { createInput } = await import('/dist/input.js')
    const root = document.body.appendChild(document.createElement('section'))
    root.tabIndex = 0
    const left = root.appendChild(document.createElement('button'))
    const right = root.appendChild(document.createElement('button'))
    left.textContent = 'Test left'
    right.textContent = 'Test right'
    const controls = createInput(root)
    const unbind = controls.bindKey('left', 'ArrowLeft')
    controls.bindKey('left', 'KeyA')
    const unbindPointer = controls.bindPointer('left', left)
    controls.bindPointer('right', right)
    window.readAction = action => ({
      pressed: controls.pressed(action), held: controls.held(action), released: controls.released(action)
    })
    window.controls = controls
    window.unbind = unbind
    window.unbindPointer = unbindPointer
    window.root = root
    window.padEvent = (side, type, pointerId) => {
      const target = side === 'left' ? left : right
      target.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', bubbles: true }))
    }
    root.focus()
  })
})

async function take(page, action = 'left') {
  return page.evaluate(name => {
    window.controls.update()
    return window.readAction(name)
  }, action)
}

test('quick tap delivers both transitions once and repeated keydown preserves held state', async ({ page }) => {
  await page.keyboard.press('ArrowLeft')
  expect(await take(page)).toEqual({ pressed: true, released: true, held: false })
  expect(await take(page)).toEqual({ pressed: false, released: false, held: false })
  await page.keyboard.down('ArrowLeft')
  expect(await take(page)).toEqual({ pressed: true, released: false, held: true })
  await page.keyboard.down('ArrowLeft')
  expect(await take(page)).toEqual({ pressed: false, released: false, held: true })
  await page.keyboard.up('ArrowLeft')
  expect(await take(page)).toEqual({ pressed: false, released: true, held: false })
})

test('independent multi-touch and keyboard bindings preserve shared held actions', async ({ page }) => {
  await page.keyboard.down('KeyA')
  await page.evaluate(() => {
    window.padEvent('left', 'pointerdown', 11)
    window.padEvent('left', 'pointerdown', 12)
    window.padEvent('right', 'pointerdown', 13)
    window.controls.update()
  })
  expect(await page.evaluate(() => window.readAction('right'))).toEqual({ pressed: true, held: true, released: false })
  await page.keyboard.up('KeyA')
  await page.evaluate(() => {
    window.padEvent('left', 'pointercancel', 11)
    window.padEvent('right', 'lostpointercapture', 13)
  })
  const states = await page.evaluate(() => {
    // Events that arrive after update are visible at the next update only.
    const before = window.readAction('right')
    window.controls.update()
    return [window.readAction('left'), window.readAction('right'), before]
  })
  expect(states).toEqual([
    { pressed: false, held: true, released: false },
    { pressed: false, held: false, released: true },
    { pressed: true, held: true, released: false }
  ])
  await page.evaluate(() => window.padEvent('left', 'pointerup', 12))
  expect(await take(page)).toEqual({ pressed: false, held: false, released: true })
})

test('focus loss, window blur and cleanup release controls without taking over typing', async ({ page }) => {
  await page.keyboard.down('ArrowLeft')
  await take(page)
  await page.getByPlaceholder('Unrelated page input').fill('typing')
  expect(await take(page)).toEqual({ pressed: false, held: false, released: true })
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('KeyA')
  await expect(page.getByPlaceholder('Unrelated page input')).toHaveValue('typinga')
  expect((await take(page)).pressed).toBe(false)
  await page.evaluate(() => {
    window.padEvent('left', 'pointerdown', 20)
    window.dispatchEvent(new Event('blur'))
  })
  expect(await take(page)).toEqual({ pressed: true, held: false, released: true })
  await page.evaluate(() => {
    window.unbind()
    window.controls.bindKey('left', 'ArrowLeft')
    window.unbind()
    window.unbindPointer()
    window.root.focus()
  })
  await page.keyboard.press('ArrowLeft')
  expect((await take(page)).pressed).toBe(true)
  await page.evaluate(() => {
    window.controls.destroy()
    window.controls.destroy()
    window.padEvent('left', 'pointerdown', 21)
  })
  await page.keyboard.press('KeyA')
  expect(await take(page)).toEqual({ pressed: false, held: false, released: false })
  await expect(page.evaluate(() => window.controls.bindKey('left', 'KeyA'))).rejects.toThrow(/destroyed/)
  await expect(page.evaluate(() => window.controls.bindPointer('left', window.root))).rejects.toThrow(/destroyed/)
})

test('input example detaches and reattaches its controls', async ({ page }) => {
  await page.getByRole('button', { name: 'Detach controls' }).click()
  await expect(page.getByRole('button', { name: 'Attach controls' })).toBeVisible()
  await page.getByRole('button', { name: 'Attach controls' }).click()
  await expect(page.getByRole('region', { name: 'Play area' })).toBeFocused()
})

test('the captured pointer stays on its original control when dragged outside', async ({ page }) => {
  const left = page.getByRole('button', { name: 'Test left' })
  const right = page.getByRole('button', { name: 'Test right' })
  await left.scrollIntoViewIfNeeded()
  const from = await left.boundingBox()
  const to = await right.boundingBox()
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2)
  expect(await take(page, 'left')).toEqual({ pressed: true, held: true, released: false })
  expect(await take(page, 'right')).toEqual({ pressed: false, held: false, released: false })
  await page.mouse.up()
  expect(await take(page, 'left')).toEqual({ pressed: false, held: false, released: true })
})
