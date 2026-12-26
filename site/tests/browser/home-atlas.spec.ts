import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { FAMILY_NODES } from '../../src/components/stage/heroNodes.ts'
import { collectProblems } from './console.ts'
import { refuseWebGL } from './webgl.ts'

/** 由課程目錄產生的公開路由表：每個家族與它的課，順序和目錄一致。 */
const { routes } = JSON.parse(readFileSync(new URL('../../public/route-summaries.json', import.meta.url), 'utf8')) as { routes: { path: string }[] }
const PARTS = (Object.keys(FAMILY_NODES) as (keyof typeof FAMILY_NODES)[]).map((id) => ({
  id,
  lessons: routes.map((route) => route.path).filter((path) => path.startsWith(`/part/${id}/`)),
}))

const scene = (page: Page, id: string) => page.locator(`#family-${id}`)

/** 用索引跳到一個家族，等軌道停下、模型就緒。 */
async function show(page: Page, id: string, ready = true) {
  // 先讓版面釘住，索引停在視窗下緣才點；和人看到它之後再點一樣。
  await page.evaluate(() => {
    const atlas = document.querySelector<HTMLElement>('.state-atlas')!
    if (atlas.getBoundingClientRect().top > 1) window.scrollTo({ top: document.querySelector<HTMLElement>('.home-hero')!.offsetHeight + 40, behavior: 'instant' })
  })
  const bar = page.locator('.family-index')
  await expect.poll(() => bar.evaluate((nav) => Math.round(innerHeight - nav.getBoundingClientRect().bottom))).toBe(0)
  await page.locator(`.family-index a[href="#family-${id}"]`).click()
  await expect(page.locator(`.family-index a[href="#family-${id}"]`)).toHaveAttribute('aria-current', 'true')
  const model = scene(page, id).locator('.family-scene__model')
  let last = ''
  await expect.poll(async () => {
    const box = JSON.stringify(await model.boundingBox())
    const still = box === last
    last = box
    return still
  }).toBe(true)
  if (ready) await expect(model).toHaveAttribute('data-stage', 'ready', { timeout: 20_000 })
  return model
}

async function openHome(page: Page, width = 1440, height = 900) {
  await page.setViewportSize({ width, height })
  await page.goto('/')
  if (width > 1024) await expect(page.locator('.state-atlas')).toHaveClass(/state-atlas--draggable/)
}

for (const width of [1440, 390]) {
  test(`${width}px: every category model answers a click without leaving the page`, async ({ page }) => {
    test.setTimeout(180_000)
    const problems = collectProblems(page)
    await openHome(page, width)
    const card = page.locator('.node-card')
    for (const { id } of PARTS) {
      const box = (await (await show(page, id)).boundingBox())!
      const names = FAMILY_NODES[id]().map((node) => node.name)
      // 由下往上逐格點，直到點中一個零件；動畫沒播完也要能點。
      search: for (let row = 0.8; row > 0.15; row -= 0.09) {
        for (let column = 0.2; column < 0.9; column += 0.08) {
          await page.mouse.click(box.x + box.width * column, box.y + box.height * row)
          await page.waitForTimeout(40)
          if (await card.count() > 0) break search
        }
      }
      await expect(card, `family ${id}`).toBeVisible()
      expect(names).toContain(await card.locator('.node-card__name').innerText())
      await page.keyboard.press('Escape')
      await expect(card).toHaveCount(0)
      await expect(page).toHaveURL(/\/$/)
    }
    expect(problems).toEqual([])
  })
}

for (const { id, lessons } of PARTS) {
  test(`family ${id}: every lesson and the category open from their own links`, async ({ page }) => {
    test.setTimeout(60_000)
    await openHome(page)
    const links = scene(page, id).locator('.family-scene__lessons a')
    await expect(links).toHaveCount(lessons.length)
    expect(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual(lessons)
    await show(page, id, false)
    // 每一列都真的點得到：正中央最上層就是這條連結。
    expect(await scene(page, id).locator('.family-scene__copy a').evaluateAll((all) => all.filter((link) => {
      const box = link.getBoundingClientRect()
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('a') !== link
    }).map((link) => link.textContent))).toEqual([])
    await links.last().click()
    await expect(page).toHaveURL(lessons.at(-1)!)
    await openHome(page)
    await show(page, id, false)
    await scene(page, id).getByRole('link', { name: '从此开始' }).click()
    await expect(page).toHaveURL(new RegExp(`/part/${id}$`))
  })
}

test('the browser itself holds the strip still while the page scrolls', async ({ page }) => {
  await openHome(page)
  await show(page, 'b', false)
  // 捲動後、任何腳本來得及修正之前就讀位置：靠 JS 拉回來的釘法在這裡會露出偏移。
  const drift = await page.evaluate(() => {
    const atlas = document.querySelector<HTMLElement>('.state-atlas')!
    return [240, 240, -360].map((top) => {
      window.scrollBy({ top, behavior: 'instant' })
      return Math.abs(Math.round(atlas.getBoundingClientRect().top))
    })
  })
  expect(drift).toEqual([0, 0, 0])
})

test('the keyboard walks the lessons and the strip follows the focus', async ({ page }) => {
  await openHome(page)
  await show(page, 'b', false)
  await scene(page, 'b').getByRole('link', { name: '从此开始' }).focus()
  await page.keyboard.press('Tab')
  for (let i = 0; i < 12; i += 1) {
    const inside = await page.evaluate(() => document.activeElement?.closest('#family-c .family-scene__copy') !== null)
    if (inside) break
    await page.keyboard.press('Tab')
  }
  const focused = page.locator('#family-c a:focus')
  await expect(focused).toBeInViewport({ ratio: 1 })
  expect(await page.locator('.state-atlas').evaluate((atlas) => atlas.scrollLeft)).toBe(0)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/part\/c$/)
})

test('touch opens a lesson from the phone layout', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const page = await context.newPage()
  await page.goto('/')
  await scene(page, 'f').scrollIntoViewIfNeeded()
  await scene(page, 'f').locator('.family-scene__lessons a').first().tap()
  await expect(page).toHaveURL(/\/part\/f\/select$/)
  await context.close()
})

test('a drag that starts on a category model moves the track and opens nothing', async ({ page }) => {
  await openHome(page)
  const box = (await (await show(page, 'c')).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 220, y, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 150)
  await expect(page.locator('.node-card')).toHaveCount(0)
  await expect(page).toHaveURL(/\/$/)
})

test('releasing a press outside the strip does not block the next drag', async ({ page }) => {
  await openHome(page)
  const atlas = page.locator('.state-atlas')
  await show(page, 'c', false)
  await atlas.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 700, clientY: 500 })
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse' })))
  const before = await page.evaluate(() => window.scrollY)
  await page.mouse.move(900, 500)
  await page.mouse.down()
  await page.mouse.move(700, 500, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 150)
})

test('without WebGL each category keeps its line drawing and all its links', async ({ page }) => {
  await refuseWebGL(page)
  await openHome(page, 390, 844)
  const model = scene(page, 'd').locator('.family-scene__model')
  await model.scrollIntoViewIfNeeded()
  await expect(model).toHaveAttribute('data-stage', 'failed', { timeout: 15_000 })
  await expect(model.locator('svg').first()).toBeVisible()
  await expect(scene(page, 'd').locator('.family-scene__lessons a')).toHaveCount(2)
})
