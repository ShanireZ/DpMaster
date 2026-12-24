import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const PARTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

/** 把第 index 個家族捲到畫面中央，等橫向軌道停下。 */
async function showFamily(page: Page, index: number) {
  await page.evaluate((i) => {
    const atlas = document.querySelector<HTMLElement>('.state-atlas')!
    const track = document.querySelector<HTMLElement>('.state-atlas__track')!
    const scene = document.querySelectorAll<HTMLElement>('.family-scene')[i]
    const hero = document.querySelector<HTMLElement>('.home-hero')!
    const left = scene.getBoundingClientRect().left - track.getBoundingClientRect().left
    const centred = left + scene.offsetWidth / 2 - atlas.clientWidth / 2
    const end = track.scrollWidth - atlas.clientWidth
    window.scrollTo({ top: hero.offsetHeight + Math.min(end, Math.max(0, centred)), behavior: 'instant' })
  }, index)
  const graphic = page.locator('.family-scene__glyph').nth(index)
  await expect(graphic).toBeInViewport({ ratio: 0.6 })
  let last = ''
  await expect.poll(async () => {
    const box = JSON.stringify(await graphic.boundingBox())
    const still = box === last
    last = box
    return still
  }).toBe(true)
  return graphic
}

test('clicking a category graphic opens that family', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [index, id] of PARTS.entries()) {
    await page.goto('/')
    await expect(page.locator('.state-atlas')).toHaveClass(/state-atlas--draggable/)
    await (await showFamily(page, index)).click()
    await expect(page, `family ${id}`).toHaveURL(new RegExp(`/part/${id}$`))
  }
})

test('a drag that starts on a category graphic moves the track and opens nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('.state-atlas')).toHaveClass(/state-atlas--draggable/)
  const box = (await (await showFamily(page, 2)).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 220, y, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 150)
  await expect(page).toHaveURL(/\/$/)
})

test('releasing a press outside the strip does not block the next drag', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const atlas = page.locator('.state-atlas')
  await expect(atlas).toHaveClass(/state-atlas--draggable/)
  await showFamily(page, 2)
  await atlas.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 700, clientY: 500 })
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' })))
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.move(900, 500)
  await page.mouse.down()
  await page.mouse.move(700, 500, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 150)
})
