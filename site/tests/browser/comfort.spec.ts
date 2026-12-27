import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { collectProblems } from './console.ts'

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)

test('the first visit follows the system theme and a saved choice wins', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/method')
  expect(await theme(page)).toBe('light')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f4f1ea')

  const toggle = page.getByRole('button', { name: '切换深浅色' })
  await expect.poll(async () => {
    if (await theme(page) === 'light') await toggle.click()
    return theme(page)
  }).toBe('dark')
  await page.reload()
  expect(await theme(page)).toBe('dark')
})

test('a light first visit keeps the prerendered page instead of drawing it again', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    // 解析到標題的當下就記住它；水合後還是同一個節點，才算沿用。
    new MutationObserver((_, observer) => {
      const heading = document.querySelector('main h1')
      if (!heading) return
      observer.disconnect()
      Object.assign(window, { firstHeading: heading })
    }).observe(document, { childList: true, subtree: true })
  })
  // 要看先後才會出錯，所以多開幾頁。
  for (const path of ['/part/c', '/part/e', '/method', '/part/a/01', '/part/g', '/part/c', '/part/e', '/method']) {
    await page.goto(path)
    await page.waitForFunction(() => Object.keys(document.querySelector('main h1')!).some((key) => key.startsWith('__react')))
    expect(await page.evaluate(() => (window as unknown as { firstHeading: Element }).firstHeading.isConnected), path).toBe(true)
  }
})

test('the phone menu takes the focus, holds the page still and closes on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/a')
  const open = page.locator('.topbar .hamburger')
  await expect.poll(async () => {
    if (await open.getAttribute('aria-expanded') === 'false') await open.click()
    return open.getAttribute('aria-expanded')
  }).toBe('true')
  await expect(page.locator('#site-sidebar')).toBeFocused()
  await expect(page.locator('#main-content')).toHaveJSProperty('inert', true)

  await page.keyboard.press('Escape')
  await expect(open).toHaveAttribute('aria-expanded', 'false')
  await expect(open).toBeFocused()
  await expect(page.locator('#main-content')).toHaveJSProperty('inert', false)
})

for (const scheme of ['light', 'dark'] as const) {
  test(`${scheme}: the play button stays readable under the pointer`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.goto('/part/a/01')
    const play = page.locator('.playback__primary').first()
    await play.scrollIntoViewIfNeeded()
    await play.hover()
    const contrast = () => play.evaluate((button) => {
      const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
      const luminance = (color: string) => {
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
        const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
          const part = value / 255
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const style = getComputedStyle(button)
      const [light, dark] = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a)
      return (light + 0.05) / (dark + 0.05)
    })
    await expect.poll(contrast).toBeGreaterThanOrEqual(4.5)
  })
}

test('formulas settle on one size instead of shaking the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/part/f/cover', '/part/a/cost2d', '/part/g/tsp']) {
    await page.goto(path)
    // 一次全部排版，才量得到每一條。
    await page.addStyleTag({ content: '* { content-visibility: visible !important }' })
    await expect.poll(() => page.locator('.mathblock[style*="--fit"]').count(), path).toBeGreaterThan(0)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(500)
    const changes = await page.evaluate(async () => {
      let count = 0
      const watch = new MutationObserver((records) => { count += records.length })
      for (const block of document.querySelectorAll('.mathblock')) watch.observe(block, { attributeFilter: ['style'] })
      await new Promise((resolve) => setTimeout(resolve, 700))
      return count
    })
    expect(changes, path).toBe(0)
  }
})

test('a formula too wide for a phone scrolls, fades on the hidden side and takes the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/part/a/01')
  const blocks = page.locator('.mathblock')
  // 捲到才排版：逐條捲到眼前，縮放與淡出才會量好。
  let wide = 0
  for (let index = 0; index < await blocks.count(); index++) {
    const block = blocks.nth(index)
    await block.scrollIntoViewIfNeeded()
    await expect.poll(() => block.evaluate((box) => (
      (box.scrollWidth - box.clientWidth > 1) === box.hasAttribute('data-more-end')))).toBe(true)
    if (await block.getAttribute('data-more-end') === null) continue
    wide++
    await expect(block).toHaveAttribute('tabindex', '0')
    await block.evaluate((box) => { box.scrollLeft = box.scrollWidth })
    await expect(block).toHaveAttribute('data-more-start', 'true')
    await expect(block).not.toHaveAttribute('data-more-end')
  }
  expect(wide).toBeGreaterThan(0)
})

for (const path of ['/part/a', '/ja/part/a', '/de/part/b', '/fr/part/e']) {
  test(`${path}: the category title fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    const title = page.getByRole('heading', { level: 1 })
    const over = await title.evaluate((heading) => {
      const range = document.createRange()
      range.selectNodeContents(heading)
      return Math.max(...[...range.getClientRects()].map((box) => box.right)) - innerWidth
    })
    expect(over).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('the missing page draws in the light theme without errors', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  const problems = collectProblems(page)
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await theme(page)).toBe('light')
  await page.waitForTimeout(800)
  expect(problems.filter((problem) => !/404/.test(problem))).toEqual([])
})

for (const width of [1440, 390]) {
  test(`${width}px: a lesson answers its question before anything else`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/part/b/lis')
    const answer = page.locator('.lesson-question__answer')
    await expect(answer).toBeVisible()
    const description = await page.locator('meta[name="description"]').getAttribute('content')
    await expect(answer).toHaveText(description!)
    const [box, first] = await Promise.all([answer.boundingBox(), page.locator('section.lesson').first().boundingBox()])
    expect(box!.y + box!.height).toBeLessThan(first!.y)
  })
}
