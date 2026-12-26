import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { collectProblems } from './console.ts'

/** 每個推演：第幾個、一個可以直接改的欄位、新值，以及改完後會跟著變的地方。 */
const DEMOS: { route: string; nth: number; field: string; from: string; to: string; tile?: boolean; still?: boolean }[] = [
  { route: '/part/a/01', nth: 0, field: '物品 1 重量 w', from: '2', to: '5' },
  { route: '/part/a/01', nth: 1, field: '物品 1 价值 v', from: '3', to: '7' },
  { route: '/part/b/lcs', nth: 0, field: '串 A第 1 个', from: 'A', to: 'D', tile: true },
  { route: '/part/b/lcs', nth: 1, field: '排列 B第 1 个', from: '2', to: '5', tile: true },
  { route: '/part/c/stone', nth: 0, field: '堆 2 石子数 a', from: '6', to: '12' },
  { route: '/part/c/stone', nth: 1, field: '堆 2 石子数 a', from: '6', to: '12' },
  { route: '/part/d/grid', nth: 1, field: '第 1 行第 2 列', from: '2', to: '9' },
  { route: '/part/f/select', nth: 0, field: '员工 1 董事长 欢乐值', from: '3', to: '19' },
  { route: '/part/g/board', nth: 0, field: '棋盘边长 N', from: '4', to: '5' },
  { route: '/part/a/complete', nth: 0, field: '物品 1 重量 w', from: '2', to: '5' },
  { route: '/part/a/complete', nth: 1, field: '物品 1 价值 v', from: '3', to: '7' },
  { route: '/part/a/multiple', nth: 0, field: '件数上限 m', from: '13', to: '7', still: true },
  { route: '/part/a/multiple', nth: 1, field: '物品 1 件数 m', from: '3', to: '1' },
  { route: '/part/a/group', nth: 0, field: '物品 1 价值 v', from: '3', to: '9' },
  { route: '/part/a/group', nth: 1, field: '物品 1 价值 v', from: '3', to: '9' },
  { route: '/part/a/mixed', nth: 0, field: '物品 1 v', from: '3', to: '8' },
  { route: '/part/a/cost2d', nth: 0, field: '物品 1 价值 v', from: '3', to: '8' },
  { route: '/part/a/dep', nth: 0, field: '物品 主件 价值 v', from: '3', to: '8' },
  { route: '/part/a/variant', nth: 0, field: '物品 1 重量 w', from: '2', to: '1' },
  { route: '/part/a/variant', nth: 1, field: '物品 1 重量 w', from: '2', to: '1' },
  { route: '/part/a/fractional', nth: 0, field: '物品 1 重量 w', from: '2', to: '5', still: true },
  { route: '/part/b/path', nth: 0, field: '第 1 行第 1 列', from: '3', to: '9' },
  { route: '/part/b/path', nth: 1, field: '行数', from: '4', to: '3' },
  { route: '/part/b/maxseg', nth: 0, field: '第 1 个', from: '-2', to: '9' },
  { route: '/part/b/maxseg', nth: 1, field: '第 2 个', from: '-1', to: '-7' },
  { route: '/part/b/lis', nth: 0, field: '第 1 个', from: '2', to: '9' },
  { route: '/part/b/lis', nth: 1, field: '第 1 个', from: '2', to: '9' },
  { route: '/part/b/edit', nth: 0, field: '源串 A第 1 个', from: 'h', to: 'r', tile: true },
  { route: '/part/b/edit', nth: 1, field: '源串 A第 1 个', from: 'h', to: 'r', tile: true },
  { route: '/part/b/fsm', nth: 0, field: '第 2 个', from: '2', to: '9' },
  { route: '/part/b/fsm', nth: 1, field: '第 1 个', from: '7', to: '2' },
  { route: '/part/b/count', nth: 0, field: '台阶数 n', from: '5', to: '8' },
  { route: '/part/b/count', nth: 1, field: '要拆的数 N', from: '5', to: '4' },
  { route: '/part/c/ring', nth: 0, field: '堆 1 石子数 a', from: '3', to: '12' },
  { route: '/part/c/ring', nth: 1, field: '堆 3 石子数 a', from: '3', to: '12', still: true },
  { route: '/part/c/palindrome', nth: 0, field: '字符串 s第 2 个', from: 'c', to: 'b', tile: true },
  { route: '/part/c/palindrome', nth: 1, field: '字符串 s第 1 个', from: 'g', to: 'e', tile: true },
  { route: '/part/c/tree', nth: 0, field: '节点 1 分数', from: '5', to: '9' },
  { route: '/part/c/tree', nth: 1, field: '节点 1 分数', from: '5', to: '9', still: true },
  { route: '/part/c/merge', nth: 0, field: '第 1 个', from: '3', to: '9' },
  { route: '/part/c/merge', nth: 1, field: '第 1 个', from: '1', to: '2' },
  { route: '/part/d/matpow', nth: 0, field: '指数 n', from: '13', to: '7' },
  { route: '/part/d/matpow', nth: 1, field: '第 2 个', from: '0', to: '2' },
  { route: '/part/e/distsum', nth: 0, field: '节点 2 人数', from: '3', to: '5', still: true },
  { route: '/part/e/inout', nth: 0, field: '拆开哪个点', from: '2', to: '3', still: true },
  { route: '/part/e/center', nth: 0, field: '从哪个点拎起来', from: '1', to: '2', still: true },
  { route: '/part/f/knapsack', nth: 0, field: '枝 1–2 苹果', from: '2', to: '9', still: true },
  { route: '/part/f/diameter', nth: 0, field: '节点 1 点权', from: '2', to: '7' },
  { route: '/part/f/cover', nth: 0, field: '节点 1 造价', from: '5', to: '9' },
  { route: '/part/f/count', nth: 0, field: '节点 1 权', from: '5', to: '9', still: true },
  { route: '/part/g/tsp', nth: 0, field: '点 2 横', from: '4', to: '7' },
  { route: '/part/g/cover', nth: 0, field: '选择 A 代价', from: '2', to: '6' },
  { route: '/part/g/plug', nth: 0, field: '几行', from: '3', to: '2' },
]

const consoleAt = async (page: Page, route: string, nth: number) => {
  await page.goto(route)
  const demo = page.locator('.demo-console').nth(nth)
  // 前面的段落陸續排版時頁面會移動，所以捲到舞台為止。
  await expect(async () => {
    await demo.locator('.stage-canvas').first().scrollIntoViewIfNeeded()
    await expect(demo.locator('.stage-canvas').first()).toHaveAttribute('data-stage-status', 'ready', { timeout: 2000 })
  }).toPass({ timeout: 20_000 })
  return demo
}

const pixels = (canvas: Locator) => canvas.evaluate((element: HTMLCanvasElement) => {
  const copy = document.createElement('canvas')
  copy.width = element.width
  copy.height = element.height
  const context = copy.getContext('2d')!
  context.drawImage(element, 0, 0)
  const { data } = context.getImageData(0, 0, copy.width, copy.height)
  let hash = 0
  for (let i = 0; i < data.length; i += 4) hash = (hash * 31 + data[i] + data[i + 1] * 3 + data[i + 2] * 7 + data[i + 3]) | 0
  return hash
})

const progress = (demo: Locator) => demo.locator('.playback__count')

for (const { route, nth, field, from, to, tile, still } of DEMOS) {
  test(`${route} #${nth}: a typed value redraws the stage and starts over; restore brings it back`, async ({ page }) => {
    const problems = collectProblems(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    const demo = await consoleAt(page, route, nth)
    const input = demo.getByRole(tile ? 'textbox' : 'spinbutton', { name: field, exact: true })
    await expect(input).toHaveValue(from)
    if (!still) {
      await demo.getByRole('button', { name: '下一步' }).click()
      await expect(progress(demo)).toHaveText(/^2\s*\//)
    }
    const canvases = demo.locator('.stage-canvas')
    const before = await Promise.all((await canvases.all()).map(pixels))

    await input.click()
    await page.keyboard.type(to)
    await expect(input).toHaveValue(to)
    if (!still) await expect(progress(demo)).toHaveText(/^1\s*\//)
    await expect.poll(async () => (await Promise.all((await canvases.all()).map(pixels))).join()).not.toBe(before.join())
    await expect(demo.getByRole('combobox', { name: '例子' })).toHaveValue('')

    await demo.getByRole('button', { name: '还原' }).click()
    await expect(input).toHaveValue(from)
    await expect(demo.getByRole('button', { name: '还原' })).toBeDisabled()
    expect(problems).toEqual([])
  })
}

test('numbers answer typing, arrow keys and sideways dragging, and refuse what does not fit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const demo = await consoleAt(page, '/part/a/01', 0)
  const weight = demo.getByRole('spinbutton', { name: '物品 2 重量 w' })

  await weight.click()
  await expect(weight).toBeFocused()
  await weight.press('ArrowUp')
  await expect(weight).toHaveValue('4')
  await weight.press('PageUp')
  await expect(weight).toHaveValue('9')

  // 填超出范围的值：说明原因、保留原值，离开后也看得到说明。
  await weight.fill('99')
  await expect(demo.getByText('物品 2：请填 1–60 的整数，已保留 9')).toBeVisible()
  await expect(weight).toHaveAttribute('aria-invalid', 'true')
  await weight.press('Tab')
  await expect(weight).toHaveValue('9')
  await expect(demo.locator('.stage-grid tbody tr')).toHaveCount(4)
  await weight.fill('')
  await weight.press('Tab')
  await expect(weight).toHaveValue('9')

  // 没聚焦时左右拖动，每 8 像素一格。
  const box = (await weight.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await demo.locator('.stage-bar').first().click({ position: { x: 4, y: 4 } })
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 24, y, { steps: 4 })
  await page.mouse.up()
  await expect(weight).toHaveValue('6')
  await expect(weight).not.toBeFocused()
})

test('a selected row marks its piece, and clicking a piece selects its row', async ({ page }) => {
  test.setTimeout(60_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  const demo = await consoleAt(page, '/part/a/01', 0)
  const prop = demo.locator('.stage-prop .stage-canvas')
  await expect(prop).toHaveAttribute('data-stage-status', 'ready', { timeout: 15_000 })
  await page.waitForTimeout(400)
  const plain = await pixels(prop)
  const rows = demo.locator('.demo-numbers tbody tr')
  await rows.nth(2).locator('th').click()
  await expect(rows.nth(2)).toHaveAttribute('data-selected', 'true')
  await expect.poll(() => pixels(prop)).not.toBe(plain)

  // 扫过画面找第一件物品：点到它，就是第一行被选中。
  const box = (await prop.boundingBox())!
  const seen = new Set<string>()
  for (let px = 12; px < box.width; px += 14) {
    for (let py = box.height * 0.3; py < box.height * 0.8; py += 14) {
      await page.mouse.click(box.x + px, box.y + py)
      const row = await rows.evaluateAll((items) => items.findIndex((item) => (item as HTMLElement).dataset.selected === 'true'))
      seen.add(String(row))
    }
    if (seen.has('0') && seen.has('1')) break
  }
  expect([...seen]).toEqual(expect.arrayContaining(['0', '1']))
})

test('strings and permutations stay inside their alphabet', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const demo = await consoleAt(page, '/part/b/lcs', 0)
  const tiles = demo.getByRole('group', { name: '串 B' }).getByRole('textbox')
  await tiles.first().click()
  await page.keyboard.type('ab')
  await expect(tiles.nth(0)).toHaveValue('A')
  await expect(tiles.nth(1)).toHaveValue('B')
  await expect(tiles.nth(2)).toBeFocused()
  await page.keyboard.type('x')
  await expect(demo.getByText('只用 A、B、C、D 四个字母，已保留 C')).toBeVisible()
  await expect(tiles.nth(2)).toHaveValue('C')
  // 一次貼上好幾個字，一塊字牌還是只放一個。
  await tiles.nth(2).fill('ABC')
  await expect(tiles).toHaveCount(5)
  await expect(tiles.nth(2)).toHaveValue('B')
  await demo.getByRole('button', { name: '串 B加一个' }).click()
  await expect(tiles).toHaveCount(6)
  await tiles.last().focus()
  await page.keyboard.press('Backspace')
  await expect(tiles).toHaveCount(5)

  const mapping = page.locator('.demo-console').nth(1)
  const first = mapping.getByRole('group', { name: '排列 A' }).getByRole('textbox')
  await first.first().click()
  await page.keyboard.type('4')
  expect(await first.evaluateAll((inputs: HTMLInputElement[]) => inputs.map((input) => input.value).join(''))).toBe('42315')
})

test('the 0/1 grid flips by click and by keyboard, and resizing keeps what was drawn', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const demo = await consoleAt(page, '/part/d/grid', 0)
  const cell = (r: number, c: number) => demo.getByRole('button', { name: `第 ${r} 行第 ${c} 列`, exact: true })
  await cell(1, 2).click()
  await expect(cell(1, 2)).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(cell(2, 2)).toBeFocused()
  await page.keyboard.press('Space')
  await expect(cell(2, 2)).toHaveAttribute('aria-pressed', 'false')
  await demo.getByRole('spinbutton', { name: '行数' }).fill('6')
  await expect(demo.locator('.demo-grid button')).toHaveCount(30)
  await expect(cell(2, 2)).toHaveAttribute('aria-pressed', 'false')
})

test('tree shapes and examples swap the whole input', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const reroot = await consoleAt(page, '/part/e/basic', 0)
  const cost = reroot.locator('.rr__cost dd')
  await expect(cost).toHaveText(['49', '14'])
  await reroot.getByRole('button', { name: '一条链' }).click()
  await expect(cost).toHaveText(['36', '12'])

  const board = await consoleAt(page, '/part/g/board', 0)
  await board.getByRole('combobox', { name: '例子' }).selectOption({ label: '4×4 放不下 5 个' })
  await expect(board.getByRole('spinbutton', { name: '放几个王 K' })).toHaveValue('5')
  await expect(board.locator('.bm__note--warn')).toBeVisible()
  await board.getByRole('button', { name: '随机' }).click()
  await expect(board.locator('.bm__note--warn')).toHaveCount(0)
})

const cell = (demo: Locator, r: number, c: number) => demo.getByRole('button', { name: `第 ${r} 行第 ${c} 列`, exact: true })
const result = (demo: Locator) => demo.locator('.demo-console__result').last()

test('the subset grid flips by click and the count follows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const subset = await consoleAt(page, '/part/g/subset', 0)
  await expect(result(subset)).toContainText('= 7 个')
  await cell(subset, 1, 2).click()
  await expect(result(subset)).toContainText('= 15 个')
  for (const c of [1, 2, 3, 4]) await cell(subset, 1, c).click()
  await expect(result(subset)).toContainText('没有非空子集')
  await cell(subset, 1, 4).click()
  await expect(result(subset)).toContainText('= 1 个')
})

test('the cover grid flips by click and the cheapest choice follows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const cover = await consoleAt(page, '/part/g/cover', 0)
  await expect(result(cover)).toContainText('最少花 4：用 A、B')
  await cell(cover, 1, 4).click()
  await expect(result(cover)).toContainText('最少花 5：用 C')
  await cell(cover, 3, 4).click()
  await expect(result(cover)).toContainText('盖不满')
})

test('the plug grid flips by click and the tilings are counted again', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const plug = await consoleAt(page, '/part/g/plug', 0)
  await expect(result(plug)).toContainText('共有 2 种铺法')
  await cell(plug, 1, 1).click()
  await expect(result(plug)).toContainText('铺不成')
  await expect(plug.locator('.playback')).toHaveCount(0)
  await cell(plug, 1, 2).click()
  await expect(result(plug)).toContainText('共有 1 种铺法')
})

for (const { route, nth, field, to, tile } of DEMOS.filter((demo) => demo.nth === 0)) for (const { width, height } of [{ width: 390, height: 844 }, { width: 640, height: 900 }]) {
  test(`${route}, ${width}px: the parameters rise from below and leave the stage in view`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' })
    const page = await context.newPage()
    const problems = collectProblems(page)
    const demo = await consoleAt(page, route, nth)
    await expect(demo.locator('.demo-console__panel')).toHaveCount(0)
    const opener = demo.getByRole('button', { name: '参数' })
    await opener.tap()
    const sheet = page.getByRole('dialog', { name: '参数' })
    await expect(sheet).toBeFocused()
    await page.waitForTimeout(250)
    const top = (await sheet.boundingBox())!.y
    const stage = (await demo.locator('.stage-canvas').first().boundingBox())!
    expect(top, `${route} sheet leaves the upper half`).toBeGreaterThanOrEqual(height * 0.5)
    expect(Math.min(top, stage.y + stage.height) - Math.max(62, stage.y), `${route} stage above the sheet`).toBeGreaterThan(180)

    const input = sheet.getByRole(tile ? 'textbox' : 'spinbutton', { name: field, exact: true })
    await input.tap()
    await page.keyboard.type(to)
    await expect(input).toHaveValue(to)
    const small = await sheet.locator('button, input:not([type=range])').evaluateAll((controls) => controls
      .map((control) => ({ name: control.getAttribute('aria-label') ?? control.textContent, box: control.getBoundingClientRect() }))
      .filter(({ box }) => box.height < 40 || box.width < 34).map(({ name }) => name))
    expect(small, `${route} touch targets`).toEqual([])
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(opener).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
    expect(problems).toEqual([])
    await context.close()
  })
}

test('the feedback button steps aside while the playback bar is under it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const demo = await consoleAt(page, '/part/a/01', 0)
  const feedback = page.getByRole('button', { name: '反馈问题或建议' })
  await demo.locator('.instrument-rail').evaluate((rail) => rail.scrollIntoView({ block: 'end', behavior: 'instant' }))
  await expect(feedback).toHaveAttribute('data-aside', 'true')
  await demo.getByRole('button', { name: '速度 2 倍' }).click({ timeout: 3000 })
  await expect(demo.getByRole('button', { name: '速度 2 倍' })).toHaveAttribute('aria-pressed', 'true')

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(feedback).toHaveAttribute('data-aside', 'false')
  await feedback.click()
  await expect(page.getByRole('dialog', { name: '问题反馈' })).toBeVisible()
})

test('the feedback button leaves the text alone while reading down a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/a/01')
  const feedback = page.getByRole('button', { name: '反馈问题或建议' })
  const paragraph = page.locator('.lesson .prose p').first()
  await expect(feedback).toHaveAttribute('data-aside', 'false')
  await paragraph.evaluate((text) => text.scrollIntoView({ block: 'end', behavior: 'instant' }))
  await expect(feedback).toHaveAttribute('data-aside', 'true')
  await page.evaluate(() => window.scrollBy({ top: -60, behavior: 'instant' }))
  await expect(feedback).toHaveAttribute('data-aside', 'false')
})

test('leaving the demo puts the parameter sheet away', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const demo = await consoleAt(page, '/part/a/01', 0)
  await demo.getByRole('button', { name: '参数' }).click()
  const sheet = page.getByRole('dialog', { name: '参数' })
  await expect(sheet).toBeVisible()
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(sheet).toHaveCount(0)
})

for (const route of new Set(DEMOS.map((demo) => demo.route))) test(`${route}: every console stays inside the page and keeps its transport usable at any width`, async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(route)
  await expect(page.locator('.demo-console').first()).toBeVisible()
  for (const width of [320, 360, 390, 480, 600, 700, 768, 820, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const audit = await page.locator('.demo-console').evaluateAll((demos) => demos.map((demo) => {
      const outer = demo.getBoundingClientRect()
      const controls = [...demo.querySelectorAll('.playback button')].map((button) => button.getBoundingClientRect())
      return {
        spill: demo.scrollWidth - demo.clientWidth,
        target: Math.min(44, ...controls.map((box) => Math.min(box.width, box.height))),
        // 步數、進度與速度各佔各的位置，不能疊在一起。
        overlaps: [...demo.querySelectorAll('.playback')].flatMap((bar) => {
          const parts = [...bar.querySelectorAll('button, input, .playback__count')].map((part) => part.getBoundingClientRect())
          return parts.filter((a, i) => parts.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1))
        }).length,
        outside: controls.filter((box) => box.left < outer.left - 1 || box.right > outer.right + 1).length,
      }
    }))
    for (const { spill, target, overlaps, outside } of audit) {
      expect(spill, `${route} ${width}px spill`).toBeLessThanOrEqual(1)
      expect(target, `${route} ${width}px transport target`).toBeGreaterThanOrEqual(44)
      expect(overlaps, `${route} ${width}px transport overlaps`).toBe(0)
      expect(outside, `${route} ${width}px transport outside`).toBe(0)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${route} ${width}px`).toBeLessThanOrEqual(1)
  }
})
