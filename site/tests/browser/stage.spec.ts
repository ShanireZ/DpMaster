import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { FAMILY_NODES, homeNodes } from '../../src/components/stage/heroNodes.ts'
import type { StageNode } from '../../src/components/stage/heroNodes.ts'
import { cardFormulas, nodeLabel } from '../../src/components/stage/nodeKit.ts'
import { centre } from './centre.ts'
import { collectProblems } from './console.ts'
import { FAMILIES } from './lessonPages.ts'
import { refuseWebGL } from './webgl.ts'

/** 各課的立體推演數量；still 是沒有播放列、只隨參數改變的那幾個。 */
const LESSONS: { route: string; stages: number; still?: number[] }[] = [
  { route: '/part/a/01', stages: 3 },
  { route: '/part/b/lcs', stages: 2 },
  { route: '/part/c/stone', stages: 3 },
  { route: '/part/d/grid', stages: 2 },
  { route: '/part/e/basic', stages: 1 },
  { route: '/part/f/select', stages: 1 },
  { route: '/part/g/board', stages: 1 },
  { route: '/part/a/complete', stages: 3 },
  { route: '/part/a/multiple', stages: 2, still: [0] },
  { route: '/part/a/group', stages: 3 },
  { route: '/part/a/mixed', stages: 1 },
  { route: '/part/a/cost2d', stages: 1 },
  { route: '/part/a/dep', stages: 1 },
  { route: '/part/a/variant', stages: 2 },
  { route: '/part/a/fractional', stages: 1, still: [0] },
  { route: '/part/b/path', stages: 2 },
  { route: '/part/b/maxseg', stages: 3 },
  { route: '/part/b/lis', stages: 2 },
  { route: '/part/b/edit', stages: 2 },
  { route: '/part/b/fsm', stages: 2 },
  { route: '/part/b/count', stages: 2 },
  { route: '/part/c/ring', stages: 2, still: [1] },
  { route: '/part/c/palindrome', stages: 2 },
  { route: '/part/c/tree', stages: 2, still: [1] },
  { route: '/part/c/merge', stages: 2 },
  { route: '/part/d/matpow', stages: 2 },
  { route: '/part/e/distsum', stages: 1, still: [0] },
  { route: '/part/e/inout', stages: 1, still: [0] },
  { route: '/part/e/center', stages: 1, still: [0] },
  { route: '/part/f/knapsack', stages: 1, still: [0] },
  { route: '/part/f/diameter', stages: 1 },
  { route: '/part/f/cover', stages: 1 },
  { route: '/part/f/count', stages: 1, still: [0] },
  { route: '/part/g/tsp', stages: 1 },
  { route: '/part/g/cover', stages: 1 },
  { route: '/part/g/subset', stages: 1 },
  { route: '/part/g/plug', stages: 1 },
]

interface PageTop { route: string; hero: string; still: string; nodes: StageNode[] }
const COVERS: PageTop[] = [
  { route: '/', hero: '.home-hero', still: '.home-hero__image', nodes: homeNodes() },
  ...Object.entries(FAMILY_NODES).map(([id, nodes]) => ({ route: `/part/${id}`, hero: '.partcover__art', still: '.partcover__family-art', nodes: nodes() })),
]
const HEROES: [string, PageTop[]][] = [
  ['home and families', COVERS],
  ...FAMILIES.map(({ family, pages }): [string, PageTop[]] => [
    `lessons ${family}`, pages.map(({ route, top }) => ({ route, hero: '.typehead__glyph', still: '.poly-lesson-plate', nodes: top() })),
  ]),
]
/** 舊圖：首頁底圖、家族主圖與課程圖版。 */
const OLD_PICTURE = /dpmaster-social|-hero|-lessons/

const DEMO = '.dpviz--stage, .stage-figure'

/** 畫面的指紋：非透明像素數、佔畫布的比例，與取樣後的顏色總和。 */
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
  return { ink, cover: ink / (copy.width * copy.height), hash }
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

for (const [name, part] of HEROES) {
  test(`${name}: the page top draws itself and downloads no old picture`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = collectProblems(page)
    const pictures: string[] = []
    page.on('request', (request) => {
      if (OLD_PICTURE.test(request.url()) && request.resourceType() === 'image') pictures.push(request.url())
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    for (const { route, hero, still } of part) {
      await page.goto(route)
      const root = page.locator(hero).first()
      await expect(root, route).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
      const canvas = root.locator('.stage-canvas')
      await expect(canvas).toHaveAttribute('aria-hidden', 'true')
      await expect.poll(async () => (await picture(canvas)).ink, { message: `${route} draws something` }).toBeGreaterThan(2000)
      await expect(root.locator(still)).toHaveCount(0)
      // 課程圖版原本有文字說明，換成立體畫面後不能丟。
      if (still === '.poly-lesson-plate') await expect(root.getByRole('img', { name: /：.+/ }), route).toHaveCount(1)
    }
    expect(pictures).toEqual([])
    expect(problems).toEqual([])
  })

  test(`${name}: clicking a piece explains it, and its sources can be followed`, async ({ page }) => {
    test.setTimeout(180_000)
    const problems = collectProblems(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    const card = page.locator('.node-card')
    const title = card.locator('.node-card__name')

    const matches = async (nodes: StageNode[]) => {
      const node = nodes.find((candidate) => candidate.name === shown)!
      expect(node, `${shown} is a node of this page`).toBeDefined()
      if (node.value !== undefined) await expect(card.locator('.node-card__value')).toHaveText(node.value)
      await expect(card.locator('.node-card__formulas code')).toHaveText(cardFormulas(node))
      await expect(card.locator('.node-card__sources button')).toHaveText(node.sources.map((source) => source.note))
      return node
    }
    let shown = ''

    for (const { route, hero, nodes } of part) {
      await page.goto(route)
      const root = page.locator(hero).first()
      await expect(root, route).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
      const canvas = root.locator('.stage-canvas')
      await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)

      // 逐格點過整張畫面，直到點中一個有來源的零件；它們可能擺在最左或最右。
      const box = (await canvas.boundingBox())!
      let node: StageNode | undefined
      search: for (let row = 0.72; row > 0.2; row -= 0.08) {
        for (let column = 0.08; column < 0.96; column += 0.06) {
          await page.mouse.click(box.x + box.width * column, box.y + box.height * row)
          await page.waitForTimeout(40)
          if (await card.count() === 0) continue
          shown = await title.innerText()
          node = await matches(nodes)
          if (node.sources.length > 0) break search
          await page.keyboard.press('Escape')
          await expect(card).toHaveCount(0)
        }
      }
      expect(node?.sources.length, `${route}: a piece with sources answers the click`).toBeGreaterThan(0)
      await expect(card).toBeVisible()

      const source = nodes[node!.sources[0].id]
      await card.locator('.node-card__sources button').first().click()
      await expect(title).toHaveText(source.name)
      shown = source.name
      await matches(nodes)

      await page.keyboard.press('Escape')
      await expect(card).toHaveCount(0)
      await expect(page, route).toHaveURL(new RegExp(`${route}$`))
    }
    expect(problems).toEqual([])
  })
}

test('only the corner button replays a page top', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/c')
  const canvas = page.locator('.partcover__art .stage-canvas')
  await expect(canvas).toHaveAttribute('data-stage-status', 'ready', { timeout: 15_000 })
  // 拱一座座搭起來，播完後不再增加。比的是佔畫布的比例：電腦忙時播放中會自動降解析度，像素數跟著變少。
  await page.waitForTimeout(9000)
  const whole = (await picture(canvas)).cover
  const box = (await canvas.boundingBox())!
  await page.mouse.click(box.x + 6, box.y + box.height - 6)
  await page.waitForTimeout(700)
  expect((await picture(canvas)).cover).toBeGreaterThan(whole * 0.9)
  await page.getByRole('button', { name: '重播动画' }).click()
  await page.waitForTimeout(700)
  expect((await picture(canvas)).cover).toBeLessThan(whole * 0.9)
})

test('the pieces of a page top are reachable from the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/part/c/stone')
  const list = page.getByRole('list', { name: '图中的节点' })
  await expect(list).toBeAttached({ timeout: 15_000 })
  await page.getByRole('button', { name: '重播动画' }).focus()
  await page.keyboard.press('Tab')
  await expect(list.getByRole('button').first()).toBeFocused()
  await page.keyboard.press('End')
  const last = list.getByRole('button').last()
  await expect(last).toBeFocused()
  await page.keyboard.press('Enter')
  const card = page.getByRole('dialog', { name: 'dp[1][6]' })
  await expect(card).toBeFocused()
  // 用鍵盤追到來源，焦點仍在卡片上。
  await card.getByRole('button', { name: /^左段/ }).press('Enter')
  const traced = page.getByRole('dialog', { name: 'dp[1][3]' })
  await expect(traced).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(traced).toHaveCount(0)
  await expect(last).toBeFocused()
})

test('pointing at a piece names it, and choosing it labels its sources clear of the card', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/c')
  const root = page.locator('.partcover__art')
  const tags = root.locator('.node-tag')
  const canvas = root.locator('.stage-canvas')
  await expect(page.getByRole('list', { name: '图中的节点' })).toBeAttached({ timeout: 15_000 })
  await expect(tags).toHaveCount(0)

  const nodes = FAMILY_NODES.c()
  const box = (await canvas.boundingBox())!
  let picked: StageNode | undefined
  search: for (let row = 0.3; row < 0.8; row += 0.06) {
    for (let column = 0.1; column < 0.95; column += 0.05) {
      await page.mouse.move(box.x + box.width * column, box.y + box.height * row)
      await page.waitForTimeout(40)
      if (await tags.count() === 0) continue
      const label = await tags.first().innerText()
      picked = nodes.find((node) => nodeLabel(node) === label)
      expect(picked, `${label} is a node of this page`).toBeDefined()
      if (picked!.sources.length > 1) break search
    }
  }
  expect(picked!.sources.length).toBeGreaterThan(1)
  await page.mouse.down()
  await page.mouse.up()
  const card = page.locator('.node-card')
  await expect(card).toBeVisible()
  const expected = [picked!, ...picked!.sources.map(({ id }) => nodes[id])].map(nodeLabel).toSorted()
  await expect.poll(async () => (await tags.allInnerTexts()).toSorted()).toEqual(expected)
  const over = await card.evaluate((element) => {
    const a = element.getBoundingClientRect()
    return [...document.querySelectorAll('.node-tag')].filter((tag) => {
      const b = tag.getBoundingClientRect()
      return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    }).length
  })
  expect(over).toBe(0)

  await page.keyboard.press('Escape')
  await page.mouse.move(2, 2)
  await expect(tags).toHaveCount(0)
})

test('on a phone the card docks below and leaves the piece in view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/c')
  const list = page.getByRole('list', { name: '图中的节点' })
  await expect(list).toBeAttached({ timeout: 15_000 })
  await list.getByRole('button').last().press('Enter')
  const card = page.locator('.node-card')
  await expect(card).toHaveCSS('position', 'fixed')
  const [sheet, stage] = [(await card.boundingBox())!, (await page.locator('.partcover__art').boundingBox())!]
  expect(sheet.y).toBeGreaterThan(stage.y + stage.height * 0.6)
  expect(sheet.y + sheet.height).toBeLessThanOrEqual(844)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
})

for (const { route, stages, still } of LESSONS) {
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
      await centre(page, demo.locator('.stage-canvas').first())
      await expect(demo).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
      const canvas = demo.locator('.stage-canvas').first()
      await expect.poll(async () => (await picture(canvas)).ink).toBeGreaterThan(2000)
      if (!still?.includes(i)) {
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
      }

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
  const next = page.locator('.demo-console').first().getByRole('button', { name: '下一步' })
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
  // 表比畫布窄時置中。
  const inset = await canvas.evaluate((element) => Math.max(0,
    (element.clientWidth - Number.parseFloat(getComputedStyle(element.closest('.stage-table')!).getPropertyValue('--stage-width'))) / 2))
  const column = box.x + inset + 46 + (now - 1.5) * cell
  const hits: { x: number; y: number }[] = []
  for (let y = 60; y < box.height - 10; y += 16) {
    await page.mouse.move(column, box.y + y)
    await page.waitForTimeout(60)
    if ((await picture(canvas)).hash !== quiet.hash) hits.push({ x: column, y: box.y + y })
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
  const demo = page.locator('.demo-console').first()
  const stage = demo.locator('.dpviz--stage')
  await stage.scrollIntoViewIfNeeded()
  await expect(stage).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  const headers = await stage.locator('thead th').count()
  await demo.getByRole('button', { name: /^播放/ }).click()
  await page.waitForTimeout(1500)
  const capacity = demo.getByRole('spinbutton', { name: '背包容量 m' })
  await capacity.fill('15')
  await capacity.press('Tab')
  await expect(stage.locator('thead th')).not.toHaveCount(headers)
  await expect(stage.locator('thead th')).toHaveCount(16)
  await expect(demo.getByRole('button', { name: /^播放/ })).toBeVisible()
  await expect(demo.locator('.playback__count')).toHaveText(/^1\s*\//)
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

test('without WebGL the old pictures, trees and tables take over', async ({ page }) => {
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
  await page.locator('.demo-console').first().getByRole('button', { name: '下一步' }).click()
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

test('without background shader compilation the stage still draws and stays quiet', async ({ page }) => {
  const problems = collectProblems(page)
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.getExtension
    WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return name === 'KHR_parallel_shader_compile' ? null : Reflect.apply(original, this, [name])
    } as typeof original
  })
  await page.goto('/part/d')
  await expect(page.locator('.partcover__art')).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  expect(problems).toEqual([])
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
  const demo = page.locator('.demo-console').first()
  const stage = demo.locator('.dpviz--stage')
  await stage.scrollIntoViewIfNeeded()
  await expect(stage).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  await demo.getByRole('button', { name: '参数' }).click()
  const sheet = page.getByRole('dialog', { name: '参数' })
  await sheet.getByRole('spinbutton', { name: '背包容量 m' }).fill('60')
  const add = sheet.getByRole('button', { name: '加物品' })
  // 到達上限後按鈕會整個移除。
  while (await add.count() > 0) await add.click()
  await sheet.getByRole('button', { name: '关闭参数' }).click()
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

test('enlarging the page redraws the stage at the new sharpness', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'page zoom is emulated over CDP')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/part/a/01')
  const canvas = page.locator('.typehead__glyph .stage-canvas')
  await expect(canvas).toHaveAttribute('data-stage-status', 'ready', { timeout: 15_000 })
  const sharpness = () => canvas.evaluate((element: HTMLCanvasElement) => Math.round((element.width / element.clientWidth) * 10) / 10)
  expect(await sharpness()).toBe(1)
  // 放大到兩倍：版面寬度減半，每個 CSS 像素變成兩個螢幕像素。
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 450, deviceScaleFactor: 2, mobile: false })
  await expect.poll(sharpness).toBe(2)
})

test('a resting page top redraws at no more than 30 frames a second', async ({ page }) => {
  await page.goto('/part/a/01')
  const canvas = page.locator('.stage-hero canvas')
  await expect(canvas).toHaveAttribute('data-stage-status', 'ready', { timeout: 20_000 })
  // 開場動畫照常全速；播完之後才算閒置。
  await expect.poll(() => canvas.evaluate(async (element: HTMLCanvasElement) => {
    const context = element.getContext('2d')!
    const copy = context.drawImage
    let frames = 0
    context.drawImage = function (...args: unknown[]) {
      frames++
      return Reflect.apply(copy, this, args)
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
    context.drawImage = copy
    return frames > 5 && frames <= 32
  }), { timeout: 20_000 }).toBe(true)
})
