import { expect, test } from '@playwright/test'
import { collectProblems } from './console.ts'

const ALL_LESSON_ROUTES = [
  '/part/a/01',
  '/part/a/complete',
  '/part/a/multiple',
  '/part/a/group',
  '/part/a/mixed',
  '/part/a/cost2d',
  '/part/a/dep',
  '/part/a/variant',
  '/part/a/fractional',
  '/part/b/path',
  '/part/b/maxseg',
  '/part/b/lis',
  '/part/b/lcs',
  '/part/b/edit',
  '/part/b/fsm',
  '/part/b/count',
  '/part/c/stone',
  '/part/c/ring',
  '/part/c/palindrome',
  '/part/c/tree',
  '/part/c/merge',
  '/part/d/grid',
  '/part/d/matpow',
  '/part/e/basic',
  '/part/e/distsum',
  '/part/e/inout',
  '/part/e/center',
  '/part/f/select',
  '/part/f/knapsack',
  '/part/f/diameter',
  '/part/f/cover',
  '/part/f/count',
  '/part/g/board',
  '/part/g/tsp',
  '/part/g/cover',
  '/part/g/subset',
  '/part/g/plug',
] as const

const REPRESENTATIVE_LESSONS = [
  { route: '/part/a/01' },
  { route: '/part/a/dep' },
  { route: '/part/b/lcs' },
  { route: '/part/b/fsm' },
  { route: '/part/c/stone' },
  { route: '/part/c/ring' },
  { route: '/part/d/grid' },
  { route: '/part/d/matpow' },
  { route: '/part/e/basic' },
  { route: '/part/e/distsum' },
  { route: '/part/f/knapsack' },
  { route: '/part/f/cover' },
  { route: '/part/g/board' },
  { route: '/part/g/plug' },
] as const

for (const family of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
  test(`${family}: every lesson uses the approved instrument shell without page overflow`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1440, height: 900 })

    for (const route of ALL_LESSON_ROUTES.filter((lesson) => lesson.startsWith(`/part/${family}/`))) {
      await page.goto(route)
      await expect(page.locator('.typepage')).toHaveAttribute('data-demo-standard', 'instrument')
      await expect(page.locator('.typepage')).toHaveAttribute('data-demo-intensity', 'enhanced')
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
        `${route} should not overflow horizontally`,
      ).toBe(true)

      const instruments = page.locator('.demo-console')
      expect(await instruments.count(), `${route} should expose at least one algorithm instrument`).toBeGreaterThan(0)

      // 常見的筆電寬度下，參數台仍在舞台旁邊，不收進抽屜。
      await page.setViewportSize({ width: 1280, height: 800 })
      // 畫面外的段落（content-visibility）改寬度後，Chromium 第一次回報的尺寸可能還是舊的，所以重讀到穩定。
      await expect.poll(() => instruments.evaluateAll((consoles) => consoles.every((element) => {
        const stage = element.querySelector('.demo-console__stage')!.getBoundingClientRect()
        const panel = element.querySelector('.demo-console__panel')!.getBoundingClientRect()
        return panel.width > 0 && panel.left >= stage.right - 1
      })), { message: `${route} should keep the parameters beside the stage` }).toBe(true)
      await page.setViewportSize({ width: 1440, height: 900 })
    }
  })
}

test('no lesson requests the retired demo sculptures', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  const sculptures: string[] = []
  page.on('request', (request) => { if (/-instrument-v\d/.test(request.url())) sculptures.push(request.url()) })
  for (const route of ALL_LESSON_ROUTES) {
    await page.goto(route)
    await expect(page.locator('.demo-console').first()).toBeVisible()
    await expect(page.locator('[data-demo-hero]')).toHaveCount(0)
  }
  expect(sculptures).toEqual([])
})

test('approved review archive links every high-fidelity representative lesson', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('dpmaster:body-demo-review:v1', '{}')
  })
  await page.goto('/lab/body-demo-standard')
  await page.getByRole('button', { name: '打开评审归档' }).click()

  const review = page.getByRole('dialog', { name: '代表课程评审归档' })
  await expect(review).toBeVisible()
  await expect(review.locator('.standard-review__routes a')).toHaveCount(REPRESENTATIVE_LESSONS.length)
  expect(await review.locator('.standard-review__routes a').evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')),
  )).toEqual(REPRESENTATIVE_LESSONS.map(({ route }) => route))
})

test('A/01 puts the live table first and keeps it in step with the edited numbers', async ({ page }) => {
  test.setTimeout(60_000)
  const consoleProblems = collectProblems(page)

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a/01')

  const demo = page.locator('.demo-console').first()
  const stage = demo.locator('.dpviz--stage')
  await stage.scrollIntoViewIfNeeded()
  await expect(stage).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  await expect(demo.locator('[data-demo-hero]')).toHaveCount(0)

  const capacity = demo.getByRole('spinbutton', { name: '背包容量 m' })
  await capacity.fill('20')
  const firstWeight = demo.getByRole('spinbutton', { name: '物品 1 重量 w' })
  await firstWeight.fill('7')
  await demo.getByRole('button', { name: '加物品' }).click()
  await expect(demo.locator('.demo-numbers tbody tr')).toHaveCount(4)
  await expect(capacity).toHaveValue('20')
  await expect(firstWeight).toHaveValue('7')
  await expect(stage.locator('thead th')).toHaveCount(21)
  await expect(stage.locator('tbody tr')).toHaveCount(5)

  const next = demo.getByRole('group', { name: 'DP 表格逐帧播放' }).getByRole('button', { name: '下一步' })
  for (let index = 0; index < 21; index += 1) await next.click()

  const scroller = demo.locator('.demo-table-viewport__scroller')
  expect(await scroller.evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingBottom))).toBeGreaterThanOrEqual(8)
  expect(await scroller.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
  // 畫布跟著捲動位置畫：目前格所在的欄必須落在可視寬度內。
  expect(await stage.evaluate((element) => {
    const cell = element.querySelector<HTMLTableCellElement>('td[aria-current="step"]')!
    const width = Number.parseFloat(element.querySelectorAll<HTMLElement>('.stage-grid col')[1].style.width)
    const viewport = element.querySelector<HTMLElement>('.demo-table-viewport__scroller')!
    const left = 46 + (cell.cellIndex - 1) * width - viewport.scrollLeft
    return left >= -1 && left + width <= viewport.clientWidth + 1
  })).toBe(true)
  await expect(demo.locator('.demo-table-viewport__position')).not.toHaveCSS('left', '0px')
  expect(await demo.evaluate((element) => {
    const top = (selector: string) => element.querySelector(selector)!.getBoundingClientRect().top
    const box = (selector: string) => element.querySelector(selector)!.getBoundingClientRect()
    return top('.dpviz__stage') < top('.dpviz__panel') && box('.dpviz__stage').right <= box('.demo-console__panel').left
  }), 'the explanation is under the stage and the numbers are beside it').toBe(true)
  expect(await demo.evaluate((element) => {
    const instrument = element
    const nextHeading = instrument.closest('.lesson')?.nextElementSibling?.querySelector('.section-title')
    const instrumentBox = instrument.getBoundingClientRect()
    const headingBox = nextHeading?.getBoundingClientRect()
    return instrumentBox && headingBox ? headingBox.top - instrumentBox.bottom : Number.POSITIVE_INFINITY
  })).toBeLessThanOrEqual(100)

  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)
  expect(consoleProblems).toEqual([])
})

test('shared DP tables use local scrolling and the unified instrument rail', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/a/01')

  const viewport = page.locator('.demo-table-viewport').first()
  const scroller = viewport.locator('.demo-table-viewport__scroller')
  await expect(viewport).toBeVisible()
  await expect(scroller).toHaveAttribute('role', 'region')
  await expect(scroller).toHaveAttribute('tabindex', '0')
  expect(await scroller.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect(page.locator('.instrument-rail')).toHaveCount(2)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)
})

test('plug DP steps through a real tiling, keeps its table on a phone and finishes under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/g/plug')

  const demo = page.locator('.demo-console').first()
  const count = demo.locator('.playback__count')
  await expect(count).toHaveText(/^1\s*\/\s*12$/)
  await demo.getByRole('button', { name: '下一步' }).click()
  await expect(count).toHaveText(/^2\s*\/\s*12$/)

  await demo.getByText('查看数据表').click()
  await expect(demo.locator('table tbody tr')).toHaveCount(12)
  const sizes = await demo.locator('.playback button').evaluateAll((controls) => controls.map((control) => {
    const box = control.getBoundingClientRect()
    return Math.min(box.width, box.height)
  }))
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)

  for (let step = 2; step < 12; step += 1) await demo.getByRole('button', { name: '下一步' }).click()
  await expect(count).toHaveText(/^12\s*\/\s*12$/)
  await expect(demo.locator('.demo-console__result').first()).toContainText('整条线闭合')
})
