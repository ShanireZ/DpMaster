import { LOCALES, localizedPath } from '../../src/i18n/locales.ts'
import { expect, test, type Page, type Response } from '@playwright/test'

const origin = 'https://dp.round1.cc'

interface RouteExpectation {
  path: string
  title: string
  description: string
  ogType: 'website' | 'article'
  currentLabel: string
}

const routes: RouteExpectation[] = [
  {
    path: '/',
    title: 'DP大师 · 动态规划图解教程',
    description:
      '免费的动态规划图解教程：7 个家族、37 门课，逐步演示状态、转移和计算顺序，附 C++ 代码与洛谷题目，无需注册。',
    ogType: 'website',
    currentLabel: '首页',
  },
  {
    path: '/part/a',
    title: '背包 DP · DP大师',
    description:
      '背包 DP 教程，共 9 门课：01 背包、完全背包、多重背包、分组背包、混合背包、二维费用背包、有依赖的背包、背包综合变形、辨析：分数背包=贪心。容量受限下的取舍：物品件数属性决定了背包的谱系。每门都有逐步演示和配套题目。',
    ogType: 'website',
    currentLabel: '背包 DP',
  },
  {
    path: '/part/a/01',
    title: '01 背包 · 背包 DP · DP大师',
    description:
      '01 背包每件最多取一次。f[j] 要用上一件物品算出的 f[j−w]：容量从大到小更新时，它还没被改写；从小到大更新，就会把同一件物品取好几次。',
    ogType: 'article',
    currentLabel: '01 背包',
  },
  {
    path: '/method',
    title: '动态规划通用方法论 · DP大师',
    description:
      '用状态设计、转移方程、计算顺序、空间优化和调试清单，建立可复用的动态规划解题方法。',
    ogType: 'website',
    currentLabel: '通用方法论',
  },
  {
    path: '/part/g/plug',
    title: '插头 DP · 状压 DP · DP大师',
    description:
      '插头 DP 一格一格推进，只记轮廓线上每个位置有没有线、是左括号还是右括号。括号配对表示哪两个线头相连，整条轮廓线就能压成一个整数。',
    ogType: 'article',
    currentLabel: '插头 DP',
  },
]

function captureBrowserErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`page: ${error.message}`))
  return errors
}

function routeByPath(path: string): RouteExpectation {
  const route = routes.find((candidate) => candidate.path === path)
  if (!route) throw new Error(`Missing browser route expectation for ${path}`)
  return route
}

async function assertRoute(
  page: Page,
  route: RouteExpectation,
  browserErrors: string[],
  response?: Response | null,
): Promise<void> {
  if (response !== undefined) {
    expect(response).not.toBeNull()
    expect(response?.status()).toBe(200)
  }
  await expect(page).toHaveTitle(route.title)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    route.description,
  )
  const abstract = await page.locator('meta[name="abstract"]').getAttribute('content')
  expect(abstract?.length).toBeGreaterThanOrEqual(30)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${origin}${route.path}`,
  )
  const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
    links.map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')]))
  expect(alternates).toEqual([
    ...LOCALES.map((locale) => [locale.lang, `${origin}${localizedPath(route.path, locale.prefix)}`]),
    ['x-default', `${origin}${route.path}`],
  ])
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
    'content',
    route.ogType,
  )
  const structuredData = JSON.parse(
    (await page.locator('#dp-structured-data').textContent()) ?? '{}',
  ) as { '@graph'?: Array<{ '@type'?: string | string[] }> }
  const structuredTypes = structuredData['@graph']
    ?.flatMap((entry) => Array.isArray(entry['@type']) ? entry['@type'] : [entry['@type']])
    .filter(Boolean) ?? []
  expect(structuredTypes).toContain('Organization')
  expect(structuredTypes).toContain('WebSite')
  expect(structuredTypes).toContain(
    route.ogType === 'article'
      ? 'LearningResource'
      : route.path.startsWith('/part/')
        ? 'CollectionPage'
        : 'WebPage',
  )
  if (route.path !== '/') expect(structuredTypes).toContain('BreadcrumbList')
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('.route-announcer')).toHaveText(`已进入 ${route.title}`)
  await expect(
    page.locator(`nav[aria-label="主导航"] a[href="${route.path}"]`),
  ).toHaveAttribute('aria-current', 'page')
  if (route.path === '/') {
    await expect(page.locator('nav[aria-label="面包屑"]')).toHaveCount(0)
  } else {
    await expect(
      page.locator('nav[aria-label="面包屑"] [aria-current="page"]'),
    ).toHaveText(route.currentLabel)
  }
  expect(browserErrors).toEqual([])
}

for (const route of routes.filter(({ path }) => path !== '/part/g/plug')) {
  test(`${route.path} exposes production route metadata and current-page state`, async ({ page }) => {
    const browserErrors = captureBrowserErrors(page)
    const response = await page.goto(route.path)

    await assertRoute(page, route, browserErrors, response)
  })
}

test('/part/g/plug works as an explicit direct production-preview deep link', async ({ page }) => {
  const browserErrors = captureBrowserErrors(page)
  const route = routeByPath('/part/g/plug')
  const response = await page.goto(route.path)

  await assertRoute(page, route, browserErrors, response)
})

test('direct lesson response contains prerendered HTML before JavaScript hydration', async ({
  request,
}) => {
  const response = await request.get('/part/a/01')
  expect(response.status()).toBe(200)
  const html = await response.text()
  expect(html).toContain('<div id="root">')
  expect(html).not.toContain('<div id="root"></div>')
  expect(html).toContain('<h1')
  expect(html).toContain('01 背包')
  expect(html).toContain('<link rel="canonical" href="https://dp.round1.cc/part/a/01"')
  expect(html).toContain('"@type":["LearningResource","TechArticle"]')
  expect(html).toContain('data-dp-route-css')
  expect(html).not.toContain('<!--$?-->')
  expect(html).not.toContain('id="S:')
  expect(html).not.toContain('$RB=function')
})

test('first paint keeps the prerendered route styled and avoids visible hydration shift', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('dp-master-theme', 'light')
    ;(window as typeof window & { __dpCls?: number }).__dpCls = 0
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & {
        value: number
        hadRecentInput: boolean
      }>) {
        if (!entry.hadRecentInput) {
          const target = window as typeof window & { __dpCls?: number }
          target.__dpCls = (target.__dpCls || 0) + entry.value
        }
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })

  await page.goto('/part/a/01')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('html')).toHaveAttribute('data-part', 'a')
  await expect(page.locator('link[data-dp-route-css]')).not.toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('01 背包')
  await page.waitForTimeout(800)

  const cls = await page.evaluate(
    () => (window as typeof window & { __dpCls?: number }).__dpCls || 0,
  )
  expect(cls).toBeLessThan(0.05)
})

test('unknown routes return the themed document with HTTP 404 and noindex', async ({ page }) => {
  const browserErrors = captureBrowserErrors(page)
  const response = await page.goto('/this-route-does-not-exist')

  expect(response).not.toBeNull()
  expect(response?.status()).toBe(404)
  await expect(page).toHaveTitle('页面未找到 · DP大师')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex,nofollow',
  )
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('状态不可达 · 页面越界')
  expect(browserErrors).toEqual([
    'console: Failed to load resource: the server responded with a status of 404 (Not Found)',
  ])
})

test('/about is absent from navigation and resolves through the removed-route 404', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('nav[aria-label="主导航"] a[href="/about"]')).toHaveCount(0)
  await expect(page.getByText('关于 · 如何使用', { exact: true })).toHaveCount(0)

  const response = await page.goto('/about')
  expect(response).not.toBeNull()
  expect(response?.status()).toBe(404)
  await expect(page).toHaveTitle('页面未找到 · DP大师')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('状态不可达 · 页面越界')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow')
})

test('client navigation refreshes the complete route contract', async ({ page }) => {
  const browserErrors = captureBrowserErrors(page)
  const home = routeByPath('/')
  const response = await page.goto(home.path)
  await assertRoute(page, home, browserErrors, response)

  const familyLink = page.locator('nav[aria-label="主导航"] a[href="/part/a"]')
  await familyLink.click()
  await expect(page).toHaveURL('/part/a')
  await assertRoute(page, routeByPath('/part/a'), browserErrors)
})

test('keyboard route navigation and skip-link activation focus main without stealing initial focus', async ({
  page,
}) => {
  const browserErrors = captureBrowserErrors(page)
  await page.goto('/')
  const main = page.locator('#main-content')
  await expect(main).toBeVisible()
  await expect(main).not.toBeFocused()

  const familyLink = page.locator('nav[aria-label="主导航"] a[href="/part/a"]')
  await familyLink.focus()
  await expect(familyLink).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL('/part/a')
  await expect(main).toBeFocused()

  await page.goto('/')
  await expect(main).toBeVisible()
  await expect(main).not.toBeFocused()
  await page.keyboard.press('Tab')
  const skipLink = page.getByRole('link', { name: '跳到主要内容' })
  await expect(skipLink).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(main).toBeFocused()
  expect(browserErrors).toEqual([])
})

test('problem pagination and filters survive reload through URL state', async ({ page }) => {
  await page.goto('/problems')
  const rows = page.locator('.prob')
  await expect(rows).toHaveCount(30)

  await page.getByRole('button', { name: '下一页' }).click()
  await expect(page).toHaveURL(/\/problems\?page=2$/)
  expect(await rows.count()).toBeLessThanOrEqual(30)

  const search = page.getByRole('textbox', { name: '搜索题目' })
  await search.fill('P1048')
  await expect(page).toHaveURL(/q=P1048/)
  await expect(page).not.toHaveURL(/page=/)
  await expect(rows.first()).toBeVisible()

  await page.reload()
  await expect(search).toHaveValue('P1048')
  expect(await rows.count()).toBeLessThanOrEqual(30)
})

test('lesson outline remains available without recording local learning progress', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => localStorage.removeItem('dp-master-progress:v1'))
  await page.goto('/part/a/01')

  const outline = page.locator('aside[aria-label="本课目录"]')
  await expect(outline).toBeVisible()
  await expect.poll(
    () => outline.getByRole('link').count(),
    { message: 'wait for the hydrated lesson headings to populate the outline' },
  ).toBeGreaterThan(3)
  await expect(outline.locator('.lesson-outline__status')).toHaveCount(0)
  await expect(outline.getByText('读到文末自动完成', { exact: true })).toHaveCount(0)

  await expect(page.getByRole('button', { name: /学完/ })).toHaveCount(0)
  await expect(page.locator('.lesson-completion-marker')).toHaveCount(0)
  await expect(page.locator('.nav-type__progress')).toHaveCount(0)
  await page.locator('.type-nav').scrollIntoViewIfNeeded()
  await expect.poll(
    () => page.evaluate(() => localStorage.getItem('dp-master-progress:v1')),
  ).toBeNull()
  await expect(page.getByText('学习进度', { exact: true })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('button', { name: /学完/ })).toHaveCount(0)
  await expect(page.locator('.nav-type__progress')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('dp-master-progress:v1'))).toBeNull()
})

test('desktop sidebar aligns nested lessons and remembers its compact rail state', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a/01')

  const sidebar = page.locator('#site-sidebar')
  const brand = page.locator('.brand__wordmark')
  await expect(brand).toContainText('DP大师')
  await expect(brand).toContainText('DP Master')
  await expect(page.getByText('<DP Master>', { exact: true })).toHaveCount(0)

  const brandPosition = await brand.boundingBox()
  const brandMarkPosition = await page.locator('.brand__mark').boundingBox()
  const familyBadgePosition = await page.locator(
    '.nav-part.active .nav-part__badge',
  ).boundingBox()
  const parentTitle = await page.locator('.nav-part.active .nav-part__title').boundingBox()
  const childTitle = await page.locator('.nav-type.active .nav-type__label').boundingBox()
  expect(brandPosition).not.toBeNull()
  expect(brandMarkPosition).not.toBeNull()
  expect(familyBadgePosition).not.toBeNull()
  expect(parentTitle).not.toBeNull()
  expect(childTitle).not.toBeNull()
  expect(
    Math.abs(
      (brandMarkPosition?.x ?? 0) + (brandMarkPosition?.width ?? 0) / 2
      - (familyBadgePosition?.x ?? 0) - (familyBadgePosition?.width ?? 0) / 2,
    ),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs((brandPosition?.x ?? 0) - (parentTitle?.x ?? 0)),
  ).toBeLessThanOrEqual(1)
  expect(Math.abs((parentTitle?.x ?? 0) - (childTitle?.x ?? 0))).toBeLessThanOrEqual(1)

  const expandedWidth = (await sidebar.boundingBox())?.width ?? 0
  const familyYBefore = await page.locator('.nav-part__code').evaluateAll((codes) =>
    codes.map((code) => code.getBoundingClientRect().y),
  )
  const collapseTransition = await page.evaluate(async () => {
    const button = document.querySelector<HTMLButtonElement>('.sidebar-collapse')
    const main = document.querySelector<HTMLElement>('.main')
    const wordmark = document.querySelector<HTMLElement>('.brand__wordmark')
    const title = document.querySelector<HTMLElement>('.nav-part__title')
    if (!button || !main || !wordmark || !title) return null
    button.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    return {
      mainTransform: getComputedStyle(main).transform,
      wordmarkDisplay: getComputedStyle(wordmark).display,
      titleDisplay: getComputedStyle(title).display,
    }
  })
  expect(collapseTransition).toEqual({
    mainTransform: 'none',
    wordmarkDisplay: 'block',
    titleDisplay: 'block',
  })
  await expect(page.locator('.shell')).toHaveClass(/shell--sidebar-collapsed/)
  await expect(page.getByRole('button', { name: '展开侧栏' })).toBeVisible()
  await expect(page.locator('.brand__mark img')).toHaveAttribute('src', '/favicon.svg')
  await expect(page.locator('.brand__mark')).toBeVisible()
  const compactLessons = page.locator('.nav-types .nav-type__compact')
  await expect(compactLessons).toHaveCount(9)
  await expect(page.locator('.nav-type.active .nav-type__compact')).toHaveText('01')
  await expect(page.locator('.nav-type.active .nav-type__compact')).toBeVisible()
  await expect
    .poll(async () => (await sidebar.boundingBox())?.width ?? expandedWidth)
    .toBeLessThan(expandedWidth)
  const familyYAfter = await page.locator('.nav-part__code').evaluateAll((codes) =>
    codes.map((code) => code.getBoundingClientRect().y),
  )
  expect(familyYAfter).toHaveLength(familyYBefore.length)
  familyYAfter.forEach((y, index) => {
    expect(Math.abs(y - familyYBefore[index])).toBeLessThanOrEqual(1)
  })
  await expect.poll(() => page.evaluate(
    () => localStorage.getItem('dp-master-sidebar-collapsed:v1'),
  )).toBe('true')

  await page.locator('.nav-types a[href="/part/a/complete"]').click()
  await expect(page).toHaveURL(/\/part\/a\/complete$/)
  await expect(page.locator('.nav-type.active .nav-type__compact')).toHaveText('02')

  await page.reload()
  await expect(page.locator('.shell')).toHaveClass(/shell--sidebar-collapsed/)
  await page.getByRole('button', { name: '展开侧栏' }).click()
  await expect(page.locator('.shell')).not.toHaveClass(/shell--sidebar-collapsed/)
})

test('home starts its entrance on the first styled frame and cancels trailing content padding', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  await expect(page.locator('.home-hero')).toBeVisible()
  await expect(page.locator('.home')).toHaveClass(/home--gsap/)
  const firstFrameContract = await page.evaluate(() => {
    const stage = document.querySelector<HTMLElement>('.home-hero__stage')
    const line = document.querySelector<HTMLElement>('[data-home-line]')
    const home = document.querySelector<HTMLElement>('.home')
    const content = document.querySelector<HTMLElement>('.content')
    const hero = document.querySelector<HTMLElement>('.home-hero')
    const atlas = document.querySelector<HTMLElement>('.state-atlas')
    const track = document.querySelector<HTMLElement>('.state-atlas__track')
    if (!stage || !line || !home || !content || !hero || !atlas || !track) return null
    return {
      lineAnimation: getComputedStyle(line).animationName,
      stageWidth: stage.getBoundingClientRect().width,
      heroWidth: hero.getBoundingClientRect().width,
      homeMarginBottom: Number.parseFloat(getComputedStyle(home).marginBottom),
      contentPaddingBottom: Number.parseFloat(getComputedStyle(content).paddingBottom),
      maximumScroll: document.documentElement.scrollHeight - window.innerHeight,
      atlasScrollEnd: hero.offsetHeight + track.scrollWidth - atlas.clientWidth,
    }
  })

  expect(firstFrameContract).not.toBeNull()
  expect(firstFrameContract?.lineAnimation).toBe('home-hero-copy-intro')
  expect(
    Math.abs(
      (firstFrameContract?.stageWidth ?? 0)
      - (firstFrameContract?.heroWidth ?? 0),
    ),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(
      (firstFrameContract?.homeMarginBottom ?? 0)
      + (firstFrameContract?.contentPaddingBottom ?? 0),
    ),
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(
      (firstFrameContract?.maximumScroll ?? 0)
      - (firstFrameContract?.atlasScrollEnd ?? 0),
    ),
  ).toBeLessThanOrEqual(2)
})

test('LIS first example shows the corrected difficulty on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 612 })
  await page.goto('/part/b/lis')

  const firstExample = page.locator('.example').first()
  await expect(firstExample.locator('.example__pid')).toHaveText('B3637')
  await expect(firstExample.locator('.example__diff')).toHaveText('普及-')
})

test('home state atlas drag stays aligned and settles without catch-up motion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  const home = page.locator('.home')
  const atlas = page.locator('.state-atlas')
  const track = page.locator('.state-atlas__track')
  await expect(home).toHaveClass(/home--gsap/)
  await expect(atlas).toHaveClass(/state-atlas--draggable/)
  await expect(page.getByText('滚动或左右拖动浏览')).toBeVisible()

  const range = await page.evaluate(() => {
    const hero = document.querySelector<HTMLElement>('.home-hero')
    const atlasElement = document.querySelector<HTMLElement>('.state-atlas')
    const trackElement = document.querySelector<HTMLElement>('.state-atlas__track')
    const routeStage = document.querySelector<HTMLElement>('.route-stage')
    if (!hero || !atlasElement || !trackElement || !routeStage) return null
    return {
      start: hero.offsetHeight,
      distance: trackElement.scrollWidth - atlasElement.clientWidth,
      routeFilter: getComputedStyle(routeStage).filter,
    }
  })

  expect(range).not.toBeNull()
  expect(range?.routeFilter).toBe('none')
  expect(range?.distance ?? 0).toBeGreaterThan(0)

  const middle = (range?.start ?? 0) + (range?.distance ?? 0) * 0.42
  await page.evaluate((scrollTop) => window.scrollTo(0, scrollTop), middle)
  await expect.poll(() => atlas.evaluate((element) =>
    Math.abs(element.getBoundingClientRect().top),
  )).toBeLessThanOrEqual(1)
  await page.evaluate(() => {
    document.documentElement.dataset.atlasNativeDragStarts = '0'
    document.addEventListener('dragstart', () => {
      const count = Number(document.documentElement.dataset.atlasNativeDragStarts ?? 0)
      document.documentElement.dataset.atlasNativeDragStarts = String(count + 1)
    }, { capture: true, once: true })
  })

  const beforeDrag = await page.evaluate(() => ({
    scrollY: window.scrollY,
    transform: getComputedStyle(
      document.querySelector<HTMLElement>('.state-atlas__track')!,
    ).transform,
  }))
  const box = await atlas.boundingBox()
  expect(box).not.toBeNull()
  const y = (box?.y ?? 0) + (box?.height ?? 0) * 0.55
  const startX = (box?.x ?? 0) + (box?.width ?? 0) * 0.72
  const leftX = (box?.x ?? 0) + (box?.width ?? 0) * 0.38
  const releaseX = (box?.x ?? 0) + (box?.width ?? 0) * 0.51
  await page.mouse.move(startX, y)
  await page.mouse.down()
  await page.mouse.move(leftX, y, { steps: 12 })
  await page.mouse.move(releaseX, y, { steps: 6 })
  await page.mouse.up()

  const released = await page.evaluate(() => {
    const matrixX = (element: Element) => {
      const transform = getComputedStyle(element).transform
      if (transform === 'none') return 0
      return new DOMMatrixReadOnly(transform).m41
    }
    const atlasElement = document.querySelector<HTMLElement>('.state-atlas')!
    const trackElement = document.querySelector<HTMLElement>('.state-atlas__track')!
    return {
      scrollY: window.scrollY,
      trackX: matrixX(trackElement),
      atlasTop: atlasElement.getBoundingClientRect().top,
      dragging: atlasElement.classList.contains('state-atlas--dragging'),
    }
  })
  await page.waitForTimeout(450)
  const settled = await page.evaluate(() => {
    const matrixX = (element: Element) => {
      const transform = getComputedStyle(element).transform
      if (transform === 'none') return 0
      return new DOMMatrixReadOnly(transform).m41
    }
    const atlasElement = document.querySelector<HTMLElement>('.state-atlas')!
    const trackElement = document.querySelector<HTMLElement>('.state-atlas__track')!
    return {
      scrollY: window.scrollY,
      trackX: matrixX(trackElement),
      atlasTop: atlasElement.getBoundingClientRect().top,
      dragging: atlasElement.classList.contains('state-atlas--dragging'),
      nativeDragStarts: Number(
        document.documentElement.dataset.atlasNativeDragStarts ?? 0,
      ),
      animatedSceneChildren: document.querySelectorAll(
        '.family-scene__model[style*="transform"], .family-scene__copy[style*="transform"]',
      ).length,
    }
  })

  await expect.poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(beforeDrag.scrollY + 200)
  expect(Math.abs(released.scrollY - settled.scrollY)).toBeLessThanOrEqual(1)
  expect(Math.abs(released.trackX - settled.trackX)).toBeLessThanOrEqual(1)
  expect(
    Math.abs(settled.trackX + settled.scrollY - (range?.start ?? 0)),
  ).toBeLessThanOrEqual(1)
  expect(Math.abs(released.atlasTop)).toBeLessThanOrEqual(1)
  expect(Math.abs(settled.atlasTop)).toBeLessThanOrEqual(1)
  expect(released.dragging).toBe(false)
  expect(settled.dragging).toBe(false)
  expect(settled.nativeDragStarts).toBe(0)
  expect(settled.animatedSceneChildren).toBe(0)
  await expect(track).not.toHaveCSS('transform', beforeDrag.transform)
  await expect(page).toHaveURL('/')
})

test('first client-side route change keeps the application shell mounted', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.evaluate(() => {
    const monitor = new MutationObserver(() => {
      if (!document.querySelector('.shell')) {
        document.documentElement.dataset.shellWasMissing = 'true'
      }
      if (document.querySelectorAll('.route-stage').length > 1) {
        document.documentElement.dataset.routeContentOverlapped = 'true'
      }
    })
    monitor.observe(document.body, { childList: true, subtree: true })
  })

  await page.getByRole('link', { name: /从背包 DP 开始/ }).click()
  await expect(page).toHaveURL(/\/part\/a$/)
  await expect(page.locator('.partcover')).toBeVisible()
  expect(await page.locator('html').getAttribute('data-shell-was-missing')).toBeNull()
  expect(await page.locator('html').getAttribute('data-route-content-overlapped')).toBeNull()
})

test('sidebar footer text stays inside the rail and centered at every sidebar width', async ({
  page,
}) => {
  // 迴歸防線：版權署名從「AzureL蔚瀾演算法」加長為「Round1 & AzureL蔚瀾演算法」後，
  // 頁腳的 white-space: nowrap 讓文字撐破了側欄。
  // ★ 必須量文字行盒而不是元素盒：overflow-wrap: anywhere 會把 fit-content
  // 收斂到軌道寬，元素盒看著沒溢出，溢出的是裡面的文字。
  // ★ 也必須覆蓋最窄的桌面寬度：寬視口下側欄更寬，裝得下就測不出來。
  const measure = () =>
    page.evaluate(() => {
      const footer = document.querySelector('.sidebar-footer')
      if (!footer) throw new Error('sidebar footer is missing')
      const style = getComputedStyle(footer)
      const box = footer.getBoundingClientRect()
      const left = box.left + Number.parseFloat(style.paddingLeft)
      const right = box.right - Number.parseFloat(style.paddingRight)

      const lines: Array<{ overflowLeft: number; overflowRight: number; centerOffset: number }> = []
      for (const child of footer.children) {
        const range = document.createRange()
        range.selectNodeContents(child)
        const byLine = new Map<number, { left: number; right: number }>()
        for (const rect of range.getClientRects()) {
          const key = Math.round(rect.top)
          const seen = byLine.get(key)
          byLine.set(key, {
            left: Math.min(seen?.left ?? rect.left, rect.left),
            right: Math.max(seen?.right ?? rect.right, rect.right),
          })
        }
        for (const line of byLine.values()) {
          lines.push({
            overflowLeft: left - line.left,
            overflowRight: line.right - right,
            centerOffset: (line.left + line.right) / 2 - (left + right) / 2,
          })
        }
      }

      const inner = document.querySelector('.sidebar-inner')
      return {
        lines,
        railOverflow: inner ? inner.scrollWidth - inner.clientWidth : 0,
        documentOverflow:
          document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })

  const assertContained = (result: Awaited<ReturnType<typeof measure>>, label: string) => {
    expect(result.lines.length, label).toBeGreaterThan(0)
    for (const line of result.lines) {
      expect(line.overflowLeft, label).toBeLessThanOrEqual(0.5)
      expect(line.overflowRight, label).toBeLessThanOrEqual(0.5)
      expect(Math.abs(line.centerOffset), label).toBeLessThanOrEqual(1)
    }
    expect(result.railOverflow, label).toBeLessThanOrEqual(0)
    expect(result.documentOverflow, label).toBeLessThanOrEqual(0)
  }

  for (const width of [1025, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.locator('.sidebar-footer')).toBeVisible()
    assertContained(await measure(), `desktop ${width}px`)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { expanded: false }).first().click()
  await expect(page.locator('.sidebar-footer')).toBeVisible()
  assertContained(await measure(), 'mobile drawer')
})
