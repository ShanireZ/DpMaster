import { expect, test, type Page } from '@playwright/test'

const representativeLessons = [
  '/part/a/01',
  '/part/b/path',
  '/part/c/stone',
  '/part/d/grid',
  '/part/e/basic',
  '/part/f/select',
  '/part/g/board',
]

async function expectTargetAligned(page: Page, selector: string): Promise<void> {
  await expect.poll(async () => {
    const [targetTop, topbarBottom] = await Promise.all([
      page.locator(selector).evaluate((target) => target.getBoundingClientRect().top),
      page.locator('.topbar').evaluate((topbar) => topbar.getBoundingClientRect().bottom),
    ])
    return Math.abs(targetTop - topbarBottom - 24)
  }).toBeLessThanOrEqual(2)
}

for (const route of representativeLessons) {
  test(`${route}: lesson outline links align with the sticky header`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route)
    const links = page.locator('.lesson-outline--desktop a')
    await expect.poll(() => links.count()).toBeGreaterThan(3)

    const link = links.nth(3)
    const href = await link.getAttribute('href')
    expect(href).toMatch(/^#section-/)
    await link.click()

    await expectTargetAligned(page, href ?? '')
    await expect(link).toHaveAttribute('aria-current', 'location')
  })
}

test('lesson outline deep links restore their offset on direct navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a/01')

  const links = page.locator('.lesson-outline--desktop a')
  await expect.poll(() => links.count()).toBeGreaterThan(3)
  const href = await links.nth(3).getAttribute('href')
  expect(href).toMatch(/^#section-/)

  await page.goto('/method')
  await page.goto(`/part/a/01${href}`)
  await expect(page.locator(href ?? '')).toBeVisible()
  await expectTargetAligned(page, href ?? '')
  await expect(
    page.locator(`.lesson-outline--desktop a[href="${href}"]`),
  ).toHaveAttribute('aria-current', 'location')
})

test('mobile outline and ordinary page fragments use the same sticky-header offset', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/a/01')

  const outline = page.locator('.lesson-outline--mobile')
  await outline.locator('summary').click()
  const links = outline.getByRole('link')
  await expect.poll(() => links.count()).toBeGreaterThan(3)
  const href = await links.nth(3).getAttribute('href')
  await links.nth(3).click()
  await expectTargetAligned(page, href ?? '')

  await page.goto('/method')
  await page.goto('/part/a#partlab-title')
  await expectTargetAligned(page, '#partlab-title')
})

// 遊戲在頁面最底下、接近時才載入：載入前頁面不夠長，標題到不了定位點。
for (const reader of ['waits', 'scrolls away'] as const) {
  test(`a link to the game ${reader === 'waits' ? 'lands on its title once the late game makes the page long enough' : 'leaves a reader who scrolled away alone'}`, async ({ page }) => {
    const { promise: hold, resolve: release } = Promise.withResolvers<void>()
    await page.route(/\/assets\/PackMasterGame-[^/]+\.js$/u, async (route) => {
      await hold
      await route.continue()
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/part/a#partlab-title')
    const game = page.locator('.deferred-game')
    await expect(game).toHaveAttribute('aria-busy', 'false')
    // 等固定時間的校正（120、500 毫秒）都過去。
    await page.waitForTimeout(1_000)
    const height = await game.evaluate((element) => element.clientHeight)
    if (reader === 'scrolls away') {
      await page.mouse.move(195, 400)
      await page.mouse.wheel(0, -300)
      await page.waitForTimeout(500)
    }
    const before = await page.evaluate(() => window.scrollY)
    release()
    await expect.poll(() => game.evaluate((element) => element.clientHeight)).toBeGreaterThan(height)
    if (reader === 'waits') return expectTargetAligned(page, '#partlab-title')
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => window.scrollY)).toBe(before)
  })
}

test('cross-page navigation resets scroll immediately instead of animating from the old page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a/01')
  await page.locator('.type-nav').scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1_000)

  await page.locator('.type-nav a').last().click()
  await expect(page).toHaveURL('/part/a/complete')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1)
})

// 落點在章節內文裡：沒有任何標題經過閱讀線，目錄仍要跟上。
test('the outline follows a jump into the middle of a section', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/g/board')
  const links = page.locator('.lesson-outline--desktop a')
  await expect.poll(() => links.count()).toBeGreaterThan(5)
  await expect(links.first()).toHaveAttribute('aria-current', 'location')

  for (const index of [5, 1, 4]) {
    const href = await links.nth(index).getAttribute('href')
    await page.locator(href!).evaluate((heading) => {
      window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY + 300, behavior: 'instant' })
    })
    await expect(links.nth(index)).toHaveAttribute('aria-current', 'location')
  }
})

test('phone: long lesson titles keep the breadcrumb on one line', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/part/d/matpow')
  // 手機放不下三層：首頁收起來，留所屬部分和課名。
  const links = page.locator('.crumbs a:visible')
  await expect(links).toHaveCount(1)
  for (const link of await links.all()) {
    expect(await link.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getClientRects().length
    })).toBe(1)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

for (const width of [320, 390, 760]) {
  test(`home at ${width}px: the stage tools stay clear of the copy`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    const tools = page.locator('.home-hero > .stage-tools')
    await expect(tools).toBeVisible({ timeout: 20_000 })
    const [a, b, bar] = await Promise.all([
      tools.boundingBox(), page.locator('.home-hero__content').boundingBox(), page.locator('.topbar').boundingBox(),
    ])
    expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y)
    expect(a!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height)
  })
}
