import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { collectProblems } from './console.ts'

/** 樣板課與各自的立體推演數量。 */
const LESSONS = [
  { route: '/part/a/01', stages: 3 },
  { route: '/part/b/lcs', stages: 2 },
  { route: '/part/c/stone', stages: 3 },
  { route: '/part/d/grid', stages: 2 },
  { route: '/part/e/basic', stages: 1 },
  { route: '/part/f/select', stages: 1 },
  { route: '/part/g/board', stages: 1 },
] as const

const HEROES = [
  { route: '/', hero: '.home-hero', still: '.home-hero__image' },
  ...'abcdefg'.split('').map((id) => ({ route: `/part/${id}`, hero: '.partcover__art', still: '.partcover__family-art' })),
  ...LESSONS.map(({ route }) => ({ route, hero: '.typehead__glyph', still: '.poly-lesson-plate' })),
]

const DEMO = '.dpviz--stage, .stage-figure'

/** 畫面的指紋：非透明像素數與取樣後的顏色總和。 */
const picture = (canvas: Locator) => canvas.evaluate((element: HTMLCanvasElement) => {
  // 讀副本：直接反覆讀舞台的畫布，瀏覽器會對頁面發出讀回效能警告。
  const copy = document.createElement('canvas')
  copy.width = element.width
  copy.height = element.height
  const context = copy.getContext('2d', { willReadFrequently: true })!
  context.drawImage(element, 0, 0)
  const { data } = context.getImageData(0, 0, copy.width, copy.height)
  let ink = 0
  let hash = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    ink++
    hash = (Math.imul(hash, 31) + data[i] * 65536 + data[i + 1] * 256 + data[i + 2]) | 0
  }
  return { ink, hash }
})

const refuseWebGL = (page: Page) => page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    return kind.startsWith('webgl') ? null : Reflect.apply(original, this, [kind, ...rest])
  } as typeof original
})

/** 記下網站建立的 WebGL 畫布，供測試讓它遺失。 */
const captureWebGL = (page: Page) => page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    const context = Reflect.apply(original, this, [kind, ...rest]) as unknown
    if (kind === 'webgl2') Object.assign(window, { stageGL: context })
    return context
  } as typeof original
})

for (const [name, part] of [['home and families', HEROES.slice(0, 8)], ['lessons', HEROES.slice(8)]] as const) {
  test(`${name}: the page top turns into a live scene without losing its picture`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = collectProblems(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    for (const { route, hero, still } of part) {
      await page.goto(route)
      const root = page.locator(hero).first()
      await expect(root, route).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
      const canvas = root.locator('.stage-canvas')
      await expect(canvas).toHaveAttribute('aria-hidden', 'true')
      await expect.poll(async () => (await picture(canvas)).ink, { message: `${route} draws something` }).toBeGreaterThan(2000)
      // 原圖仍在：首屏最先畫出、也是沒有 WebGL 時的樣子。
      await expect(root.locator(still)).toHaveCSS('opacity', '0')
      await expect(root.locator(still).locator('visible=true').first()).toBeAttached()
    }
    expect(problems).toEqual([])
  })
}

for (const { route, stages } of LESSONS) {
  test(`${route}: every reasoning stage draws, steps and offers its data table`, async ({ page }) => {
    test.setTimeout(60_000)
    const problems = collectProblems(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route)
    const demos = page.locator(DEMO)
    await expect(demos).toHaveCount(stages)
    for (let i = 0; i < stages; i++) {
      const demo = demos.nth(i)
      await demo.scrollIntoViewIfNeeded()
      await expect(demo).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
      const canvas = demo.locator('.stage-canvas').first()
      await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)
      const before = await picture(canvas)
      const next = demo.locator('xpath=ancestor-or-self::*[.//*[contains(@class, "instrument-rail")]][1]')
        .getByRole('button', { name: /^下一/ }).last()
      // 有的步驟畫面本來就不變（例如棋盤這一行不放王），所以最多走四步。
      let changed = false
      for (let step = 0; step < 4 && !changed; step++) {
        await next.click()
        await page.waitForTimeout(250)
        changed = (await picture(canvas)).hash !== before.hash
      }
      expect(changed, `${route} #${i} redraws`).toBe(true)

      const table = demo.locator('table').first()
      await demo.getByRole('button', { name: '查看数据表' }).click()
      await expect(demo).toHaveAttribute('data-table', 'open')
      expect((await table.boundingBox())!.width).toBeGreaterThan(100)
      await demo.getByRole('button', { name: '查看数据表' }).click()
      await expect(canvas).toHaveCSS('opacity', '1')
    }
    expect(problems).toEqual([])
  })
}

test('the table stage answers hover and click with the same data as its table', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/part/a/01')
  const demo = page.locator('.dpviz--stage').first()
  await demo.scrollIntoViewIfNeeded()
  await expect(demo).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  const canvas = demo.locator('.stage-canvas').first()
  await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)
  await demo.getByRole('button', { name: '俯视' }).click()
  const next = demo.getByRole('button', { name: '下一步' })
  for (let i = 0; i < 12; i++) await next.click()
  // 初始化那一步沒有目前格，回傳 null。
  const at = () => demo.locator('td[aria-current="step"]').evaluateAll((cells: HTMLTableCellElement[]) => cells[0]?.cellIndex ?? null)
  const now = (await at())!
  await page.waitForTimeout(200)
  const quiet = await picture(canvas)

  // 俯視時格子就在表格欄列的位置上：指著上一格，它亮起；點下去，推演回到寫入它的那一步。
  // 第 0 行是初始值，沒有寫入它的步驟；一路往下找到真正算過的那一格。
  const box = (await canvas.boundingBox())!
  const cell = await demo.locator('.stage-grid col').nth(1).evaluate((col: HTMLTableColElement) => Number.parseFloat(col.style.width))
  const hits: { x: number; y: number }[] = []
  for (let y = 60; y < box.height - 10; y += 16) {
    await page.mouse.move(box.x + 46 + (now - 1.5) * cell, box.y + y)
    await page.waitForTimeout(60)
    if ((await picture(canvas)).hash !== quiet.hash) hits.push({ x: box.x + 46 + (now - 1.5) * cell, y: box.y + y })
  }
  expect(hits.length, 'hovering a written cell lights it').toBeGreaterThan(0)
  let landed: number | null = now
  for (const hit of hits) {
    await page.mouse.click(hit.x, hit.y)
    await page.waitForTimeout(80)
    landed = await at()
    if (landed !== null && landed !== now) break
  }
  expect(landed, 'clicking it returns to the step that wrote it').toBe(now - 1)
})

test('editing the numbers mid-playback restarts on the new table', async ({ page }) => {
  const problems = collectProblems(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a/01')
  const demo = page.locator('.kd.demo-editor').first()
  const stage = demo.locator('.dpviz--stage')
  await stage.scrollIntoViewIfNeeded()
  await expect(stage).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  const headers = await stage.locator('thead th').count()
  await stage.getByRole('button', { name: /^播放/ }).click()
  await page.waitForTimeout(1500)
  if (!(await demo.getByRole('spinbutton', { name: 'm 数值' }).isVisible())) await demo.locator('.knapsack-settings > summary').click()
  const capacity = demo.getByRole('spinbutton', { name: 'm 数值' })
  await capacity.fill('15')
  await capacity.press('Tab')
  await expect(stage.locator('thead th')).not.toHaveCount(headers)
  await expect(stage.locator('thead th')).toHaveCount(16)
  await expect(stage.getByRole('button', { name: /^播放/ })).toBeVisible()
  await expect(stage).toHaveAttribute('data-stage', 'ready')
  expect(problems).toEqual([])
})

test('switching the theme repaints a stage that is already on screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/part/c')
  const hero = page.locator('.partcover__art')
  await expect(hero).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  const canvas = hero.locator('.stage-canvas')
  await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)
  const before = await picture(canvas)
  await page.getByRole('button', { name: '切换深浅色' }).click()
  await expect.poll(async () => (await picture(canvas)).hash).not.toBe(before.hash)
  await expect(hero).toHaveAttribute('data-stage', 'ready')
})

test('reduced motion shows the finished picture and holds it still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/part/b')
  const canvas = page.locator('.partcover__art .stage-canvas')
  await expect(canvas).toHaveAttribute('data-stage-status', 'ready', { timeout: 15_000 })
  await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)
  await page.waitForTimeout(400)
  const first = await picture(canvas)
  await page.waitForTimeout(1200)
  expect(await picture(canvas)).toEqual(first)
})

test('without WebGL the pictures, trees and tables stay as they were', async ({ page }) => {
  await refuseWebGL(page)
  const problems = collectProblems(page)
  await page.goto('/')
  await expect(page.locator('.home-hero')).toHaveAttribute('data-stage', 'failed', { timeout: 15_000 })
  await expect(page.locator('.home-hero__image')).toHaveCSS('opacity', '1')

  await page.goto('/part/a/01')
  await expect(page.locator('.typehead__glyph')).toHaveAttribute('data-stage', 'failed', { timeout: 15_000 })
  await expect(page.locator('.poly-lesson-plate')).toHaveCSS('opacity', '1')
  const table = page.locator('.dpviz--stage').first()
  await table.scrollIntoViewIfNeeded()
  await expect(table).toHaveAttribute('data-stage', 'failed', { timeout: 15_000 })
  await expect(table.locator('.stage-grid').first()).toBeVisible()
  await table.getByRole('button', { name: '下一步' }).click()
  await expect(table.locator('td[aria-current="step"]')).toHaveCount(1)

  await page.goto('/part/f/select')
  const figure = page.locator('.stage-figure').first()
  await figure.scrollIntoViewIfNeeded()
  await expect(figure).toHaveAttribute('data-stage', 'failed', { timeout: 15_000 })
  await expect(figure.locator('.stage-figure__flat svg').first()).toBeVisible()
  expect(problems).toEqual([])
})

test('a lost graphics context falls back and comes back', async ({ page }) => {
  await captureWebGL(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/part/d')
  const hero = page.locator('.partcover__art')
  await expect(hero).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  await page.evaluate(() => {
    const gl = (window as unknown as { stageGL: WebGL2RenderingContext }).stageGL
    const loss = gl.getExtension('WEBGL_lose_context')!
    Object.assign(window, { stageLoss: loss })
    loss.loseContext()
  })
  await expect(hero).toHaveAttribute('data-stage', 'failed')
  await expect(page.locator('.partcover__family-art')).toHaveCSS('opacity', '1')
  await page.evaluate(() => (window as unknown as { stageLoss: WEBGL_lose_context }).stageLoss.restoreContext())
  await expect(hero).toHaveAttribute('data-stage', 'ready')
  await expect.poll(async () => (await picture(hero.locator('.stage-canvas'))).ink).toBeGreaterThan(2000)
})

test('leaving before three.js arrives, then returning, raises nothing', async ({ page }) => {
  const problems = collectProblems(page)
  await page.route(/\/assets\/.*(runtime|kit|three|family|lesson).*\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700))
    await route.continue()
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a')
  await page.locator('a[href="/part/b"]').first().click()
  await expect(page).toHaveURL(/\/part\/b$/)
  await expect(page.locator('.partcover__art')).toHaveAttribute('data-stage', 'ready', { timeout: 20_000 })
  await page.goBack()
  await expect(page.locator('.partcover__art')).toHaveAttribute('data-stage', 'ready', { timeout: 20_000 })
  expect(problems).toEqual([])
})

test('the widest table scrolls inside its frame on a phone', async ({ page }) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/a/01')
  const demo = page.locator('.kd.demo-editor').first()
  const stage = demo.locator('.dpviz--stage')
  await stage.scrollIntoViewIfNeeded()
  await expect(stage).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  if (!(await demo.getByRole('spinbutton', { name: 'm 数值' }).isVisible())) await demo.locator('.knapsack-settings > summary').click()
  const capacity = demo.getByRole('spinbutton', { name: 'm 数值' })
  await capacity.fill('999')
  await capacity.press('Tab')
  const add = demo.getByRole('button', { name: '加物品' })
  // 到達上限後按鈕會整個移除。
  while (await add.count() > 0) await add.click()
  await expect(stage.locator('tbody tr')).toHaveCount(9)
  await expect(stage.locator('thead th')).toHaveCount(61)
  const canvas = stage.locator('.stage-canvas').first()
  await stage.scrollIntoViewIfNeeded()
  await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)
  const size = await stage.evaluate((element) => {
    const scroller = element.querySelector<HTMLElement>('.demo-table-viewport__scroller')!
    const surface = element.querySelector<HTMLCanvasElement>('.stage-canvas')!
    return {
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      scrolls: scroller.scrollWidth - scroller.clientWidth,
      canvas: surface.getBoundingClientRect().width - scroller.clientWidth,
      pixels: surface.width * surface.height,
    }
  })
  expect(size.page).toBeLessThanOrEqual(1)
  expect(size.scrolls).toBeGreaterThan(500)
  expect(size.canvas).toBeLessThanOrEqual(1)
  expect(size.pixels).toBeLessThan(4_000_000)
})
