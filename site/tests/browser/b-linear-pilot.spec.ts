import { expect, test } from '@playwright/test'
import { refuseWebGL } from './webgl.ts'

// 這裡驗收的是沒有 WebGL 時才下載的原圖；立體頁首在 stage.spec.ts。
test.beforeEach(({ page }) => refuseWebGL(page))

test('B category renders the high-fidelity polygon index sculpture and an integrated two-rail course score', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text())
  })
  page.on('pageerror', (error) => runtimeErrors.push(error.message))

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/b')

  const hero = page.locator('img.linear-hero--image[data-family-art="b"][data-family-mode="hero"]')
  await expect(hero).toBeVisible()
  await expect(hero).toHaveAttribute('alt', '')
  await expect(hero).toHaveAttribute('aria-hidden', 'true')
  await expect(hero).toHaveJSProperty('complete', true)
  const heroAsset = await hero.evaluate((image: HTMLImageElement) => ({
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    src: image.currentSrc,
  }))
  expect(heroAsset.naturalWidth).toBe(1152)
  expect(heroAsset.naturalHeight).toBe(768)
  expect(heroAsset.src).toContain('linear-hero')
  const categoryResources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((entry) => entry.name),
  )
  expect(categoryResources.some((resource) => resource.includes('backpack-hero'))).toBe(false)
  expect(categoryResources.some((resource) => resource.includes('knapsack-lessons'))).toBe(false)
  await expect(page.locator('.linear-hero__state')).toHaveCount(0)
  await expect(page.locator('[data-family-art="b"][data-family-mode="journey"]')).toBeVisible()
  await expect(page.locator('.linear-journey__relations path')).toHaveCount(6)
  await expect(page.locator('.partjourney--b .typewaypoint')).toHaveCount(7)
  await expect(page.locator('.partcover--b .partcover__glyph')).toHaveCount(0)
  const secondRowOrder = await page.locator(
    '.partjourney--b .typewaypoint--pos-5, .partjourney--b .typewaypoint--pos-6, .partjourney--b .typewaypoint--pos-7',
  ).evaluateAll((items) => items.map((item) => item.getBoundingClientRect().left))
  expect(secondRowOrder[0]).toBeGreaterThan(secondRowOrder[1])
  expect(secondRowOrder[1]).toBeGreaterThan(secondRowOrder[2])
  await expect(page.locator('.partjourney--b .typepath__transition')).toHaveCount(0)
  await expect(page.locator('.partjourney--b .typewaypoint__link .typewaypoint__arrow')).toHaveCount(7)

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 820, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport)
    const arrowGeometry = await page
      .locator('.partjourney--b .typewaypoint__link')
      .evaluateAll((links) =>
        links.map((link) => {
          const linkBox = link.getBoundingClientRect()
          const arrow = link.querySelector<HTMLElement>('.typewaypoint__arrow')
          const arrowBox = arrow?.getBoundingClientRect()
          return {
            contained: Boolean(
              arrowBox &&
              arrowBox.left >= linkBox.left &&
              arrowBox.right <= linkBox.right &&
              arrowBox.top >= linkBox.top &&
              arrowBox.bottom <= linkBox.bottom
            ),
            display: arrow ? getComputedStyle(arrow).display : 'none',
          }
        }),
      )
    expect(arrowGeometry).toHaveLength(7)
    expect(arrowGeometry.every(({ contained }) => contained)).toBe(true)
    expect(arrowGeometry.every(({ display }) => display !== 'none')).toBe(true)
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  const firstLink = page.locator('.partjourney--b .typewaypoint__link').first()
  const firstArrow = firstLink.locator('.typewaypoint__arrow')
  const idleArrow = await firstArrow.evaluate((arrow) => ({
    opacity: getComputedStyle(arrow).opacity,
    transform: getComputedStyle(arrow).transform,
  }))
  await firstLink.hover()
  await expect
    .poll(() => firstArrow.evaluate((arrow) => Number(getComputedStyle(arrow).opacity)))
    .toBeGreaterThan(Number(idleArrow.opacity))
  await expect
    .poll(() => firstArrow.evaluate((arrow) => getComputedStyle(arrow).transform))
    .not.toBe(idleArrow.transform)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.partcover__family-art')).toBeVisible()
  await expect(page.locator('.partjourney--b .partjourney__art')).toBeHidden()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)
  expect(runtimeErrors).toEqual([])
})

test('all seven B lessons use distinct accessible semantic plates', async ({ page }) => {
  test.setTimeout(60_000)
  const runtimeErrors: string[] = []
  const atlasCells = new Set<string>()
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text())
  })
  page.on('pageerror', (error) => runtimeErrors.push(error.message))

  for (const slug of ['path', 'maxseg', 'lis', 'lcs', 'edit', 'fsm', 'count'] as const) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/part/b/${slug}`)

    const plate = page.locator(`.linear-plate--${slug}[data-lesson-plate="${slug}"]`)
    await expect(plate).toBeVisible()
    await expect(plate).toHaveAttribute('data-family-art', 'b')
    await expect(plate).toHaveAttribute('data-family-mode', 'lesson')
    await expect(plate).toHaveAttribute('role', 'img')
    await expect(plate).toHaveAttribute('aria-label', /：.+/)
    const atlas = plate.locator('.poly-lesson-plate__atlas')
    await expect(atlas).toHaveJSProperty('complete', true)
    const atlasAsset = await atlas.evaluate((image: HTMLImageElement) => ({
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      src: image.currentSrc,
    }))
    expect(atlasAsset.naturalWidth).toBe(1536)
    expect(atlasAsset.naturalHeight).toBe(1024)
    expect(atlasAsset.src).toContain('linear-lessons')
    const routeResources = await page.evaluate(() =>
      performance.getEntriesByType('resource').map((entry) => entry.name),
    )
    expect(routeResources.some((resource) => resource.includes('knapsack-lessons'))).toBe(false)
    atlasCells.add(
      `${await plate.getAttribute('data-atlas-column')}:${await plate.getAttribute('data-atlas-row')}`,
    )
    await expect(page.locator('.typehead__art-code')).toHaveCount(0)
    const framing = await plate.evaluate((plateElement) => {
      const viewport = plateElement.querySelector<HTMLElement>('.poly-lesson-plate__viewport')!
      const atlas = plateElement.querySelector<HTMLImageElement>('.poly-lesson-plate__atlas')!
      const frame = plateElement.getAttribute('data-atlas-frame')!
        .split(' ')
        .map(Number)
      const [x, y, width, height] = frame
      const viewportBox = viewport.getBoundingClientRect()
      const atlasBox = atlas.getBoundingClientRect()
      const scale = atlasBox.width / atlas.naturalWidth
      const contentBox = {
        left: atlasBox.left + x * scale,
        top: atlasBox.top + y * scale,
        right: atlasBox.left + (x + width) * scale,
        bottom: atlasBox.top + (y + height) * scale,
        width: width * scale,
        height: height * scale,
      }

      return {
        overflow: getComputedStyle(viewport).overflow,
        clipPath: getComputedStyle(atlas).clipPath,
        inset: {
          left: contentBox.left - viewportBox.left,
          top: contentBox.top - viewportBox.top,
          right: viewportBox.right - contentBox.right,
          bottom: viewportBox.bottom - contentBox.bottom,
        },
        dominantOccupancy: Math.max(
          contentBox.width / viewportBox.width,
          contentBox.height / viewportBox.height,
        ),
      }
    })
    expect(framing.overflow).toBe('hidden')
    expect(framing.clipPath).not.toBe('none')
    expect(Math.min(...Object.values(framing.inset))).toBeGreaterThanOrEqual(18)
    expect(framing.dominantOccupancy).toBeGreaterThanOrEqual(0.87)
    expect(framing.dominantOccupancy).toBeLessThanOrEqual(0.89)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
    ).toBe(true)
    expect(runtimeErrors, `${slug} should hydrate without errors`).toEqual([])
  }
  expect(atlasCells.size).toBe(7)

  await page.setViewportSize({ width: 390, height: 844 })
  for (const slug of ['path', 'maxseg', 'lis', 'lcs', 'edit', 'fsm', 'count'] as const) {
    await page.goto(`/part/b/${slug}`)
    const plate = page.locator(`.linear-plate--${slug}`)
    await expect(plate).toBeVisible()
    const mobileFraming = await plate.evaluate((plateElement) => {
      const atlas = plateElement.querySelector<HTMLImageElement>('.poly-lesson-plate__atlas')!
      const [x, y, width, height] = plateElement.getAttribute('data-atlas-frame')!
        .split(' ')
        .map(Number)
      const atlasBox = atlas.getBoundingClientRect()
      const scale = atlasBox.width / atlas.naturalWidth

      return {
        left: atlasBox.left + x * scale,
        top: atlasBox.top + y * scale,
        right: atlasBox.left + (x + width) * scale,
        bottom: atlasBox.top + (y + height) * scale,
        documentWidth: document.documentElement.clientWidth,
      }
    })
    expect(mobileFraming.left).toBeGreaterThanOrEqual(0)
    expect(mobileFraming.right).toBeLessThanOrEqual(mobileFraming.documentWidth)
    expect(mobileFraming.top).toBeGreaterThanOrEqual(0)
    expect(mobileFraming.bottom).toBeGreaterThan(mobileFraming.top)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
    ).toBe(true)
  }

  await page.goto('/part/b/edit')
  await expect(page.locator('.linear-plate--edit')).toHaveAttribute('data-atlas-column', '0')
  await expect(page.locator('.linear-plate--edit')).toHaveAttribute('data-atlas-row', '1')
  await expect(page.getByText('当前前缀对', { exact: true })).toHaveCount(0)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)
})

test('LIS workbench advances a real DP state without runtime errors', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text())
  })
  page.on('pageerror', (error) => runtimeErrors.push(error.message))

  await page.goto('/part/b/lis')
  const player = page.getByRole('region', { name: '最长上升子序列推演' }).getByRole('group', { name: 'DP 表格逐帧播放' })
  await expect(player.getByText('1/56', { exact: true })).toBeVisible()
  await player.getByRole('button', { name: '下一步', exact: true }).click()
  await expect(player.getByText('2/56', { exact: true })).toBeVisible()
  await expect(player.getByText('1/56', { exact: true })).toHaveCount(0)
  expect(runtimeErrors).toEqual([])
})
