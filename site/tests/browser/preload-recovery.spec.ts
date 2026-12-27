import { expect, test } from '@playwright/test'

// route.fetch reuses pooled connections, and the preview server may already have closed an idle one.
const RESET_RETRIES = 2

// A page may still be loading chunks when its test is done; let go of them, or the run fails outside any test.
test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }))

for (const [family, heading, homeChunk] of [
  ['c', '区间 DP', 'Home'],
  ['d', '矩阵 DP', 'web-vitals'],
] as const) {
  test(`@cross-browser leaving home with ${homeChunk} pending keeps the navigation to ${family}`, async ({ page, baseURL, browserName }) => {
    // A single WebKit page process can stall for seconds on Windows; see playwright.config.ts.
    test.slow(browserName === 'webkit')
    const startupTimeout = browserName === 'webkit' ? 45_000 : 15_000
    const target = `/part/${family}`
    const chunk = new RegExp(`/assets/${homeChunk}-[^/]+\\.js$`, 'u')
    const documents: string[] = []
    const { promise: hold, resolve: release } = Promise.withResolvers<void>()
    let held = false

    page.on('request', (request) => {
      if (request.isNavigationRequest()) documents.push(new URL(request.url()).pathname)
    })
    page.on('console', (message) => {
      if (message.text() === 'test: abandoned home import rejected') release()
    })
    await page.addInitScript(() => {
      if (location.pathname !== '/') return
      window.addEventListener('vite:preloadError', (event) => {
        const { payload } = event as Event & { payload?: unknown }
        if (payload instanceof Error) {
          sessionStorage.setItem('test:abandoned-home-import', payload.message)
          console.info('test: abandoned home import rejected')
        }
      })
    })
    if (homeChunk === 'Home') {
      // Let the entry request Home after installing recovery, instead of racing the HTML preload.
      await page.route(new URL('/', baseURL).href, async (route) => {
        const response = await route.fetch({ maxRetries: RESET_RETRIES })
        const html = await response.text()
        const body = html.replace(/<link\b[^>]*\bhref="\/assets\/Home-[^"/]+\.js"[^>]*>/gu, '')
        expect(body).not.toBe(html)
        await route.fulfill({ response, body })
      })
    }
    await page.route(chunk, async (route) => {
      if (!held) {
        held = true
        await hold
      }
      await route.continue().catch(() => {
        // The held request belongs to the departing document.
      })
    })
    if (browserName === 'webkit') {
      await page.route(new URL(target, baseURL).href, async (route) => {
        // Keep the source document alive until WebKit delivers the cancelled import's error.
        await hold
        await route.continue()
      })
    }

    try {
      await page.goto('/', { waitUntil: 'commit' })
      await expect.poll(() => held, { timeout: startupTimeout }).toBe(true)
      await page.goto(target)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible({ timeout: startupTimeout })
      const state = await page.evaluate(() => ({
        recoveryKeys: Object.keys(sessionStorage).filter((key) => key.startsWith('dp:preload-recovery:')),
        abandonedImport: sessionStorage.getItem('test:abandoned-home-import'),
      }))
      if (browserName === 'webkit') expect(state.abandonedImport).toBe('Importing a module script failed.')
      expect(documents).toEqual(['/', target])
      expect(state.recoveryKeys).toEqual([])
    } finally {
      release()
    }
  })
}

for (const [family, asset, kind] of [
  ['c', 'PartPage-[^/]+\\.css', 'route stylesheet'],
  ['d', 'matrix-[^/]+\\.js', 'family art module'],
] as const) {
  test(`@cross-browser a ${kind} failure on the way to ${family} reports the reload already under way`, async ({ page, baseURL, browserName }) => {
    const path = `/part/${family}`
    const origin = 'https://dp.round1.cc'
    const failing = new RegExp(`^/assets/${asset}$`, 'u')
    // Every response passes through route.fetch, which slows WebKit's home hydration well past its usual 15 s,
    // and the fixture may hold the reload for 3 s, so 5 s is too tight for the other engines in a parallel run.
    test.slow(browserName === 'webkit')
    const startupTimeout = browserName === 'webkit' ? 45_000 : 15_000
    const clientErrors: { metadata: Record<string, unknown> }[] = []
    const { promise: report, resolve: reported } = Promise.withResolvers<void>()
    let reloads = 0
    let failures = 0

    // Exercise the production-only analytics sender, serving every response from the local fixture.
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname === '/api/analytics' && request.method() === 'POST') {
        const payload = request.postDataJSON() as { event: string, metadata: Record<string, unknown> } | null
        if (payload?.event === 'client_error') {
          clientErrors.push(payload)
          reported()
        }
        return route.fulfill({ status: 204 })
      }
      if (request.isNavigationRequest() && url.pathname === path) {
        reloads++
        // Give the departing document time to report; production networks are slower than this fixture.
        await Promise.race([report, new Promise((resolve) => setTimeout(resolve, 3000))])
      }
      if (reloads === 0 && failing.test(url.pathname)) {
        failures++
        return route.fulfill({ status: 503, headers: { 'cache-control': 'no-store' } })
      }
      try {
        const response = await route.fetch({ url: new URL(url.pathname, baseURL).href, maxRedirects: 0, maxRetries: RESET_RETRIES })
        return await route.fulfill({ response })
      } catch {
        // The reload cancels requests that still belong to the departing document.
        return route.abort().catch(() => {})
      }
    })
    await page.addInitScript((useFetch) => {
      // WebKit's request interception does not expose the beacon's Blob body.
      if (useFetch) Object.defineProperty(navigator, 'sendBeacon', { value: () => false })
      window.addEventListener('vite:preloadError', (event) => {
        const { payload } = event as Event & { payload?: unknown }
        if (payload instanceof Error && !sessionStorage.getItem('test:preload-message')) {
          sessionStorage.setItem('test:preload-message', payload.message)
        }
      })
    }, browserName === 'webkit')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`${origin}/`)
    const themeToggle = page.getByRole('button', { name: '切换深浅色' })
    await expect.poll(() => themeToggle.evaluate((button: HTMLButtonElement) => {
      if (document.documentElement.dataset.theme === 'light') return true
      button.click()
      return false
    }), { timeout: startupTimeout }).toBe(true)
    const link = page.locator(`nav[aria-label="主导航"] a[href="${path}"]`)
    await link.focus()
    await link.press('Enter')
    await expect.poll(() => reloads, { timeout: startupTimeout }).toBe(1)
    await expect(page.getByRole('heading', { level: 1, name: family === 'c' ? '区间 DP' : '矩阵 DP' })).toBeVisible({ timeout: startupTimeout })
    expect(failures).toBeGreaterThan(0)

    const originalMessage = await page.evaluate(() => sessionStorage.getItem('test:preload-message'))
    expect(originalMessage).toBeTruthy()
    await expect.poll(() => clientErrors.length, { timeout: startupTimeout }).toBeGreaterThan(0)
    expect(clientErrors[0]).toMatchObject({
      event: 'client_error',
      path,
      metadata: { source: 'react_boundary', recovery: 'auto_reload' },
    })
    // Firefox aborts other chunks' stylesheet preloads once the reload starts, and the boundary may catch that first.
    expect(clientErrors[0].metadata.message).toMatch(/dynamically imported module|Importing a module script failed|Unable to preload CSS/u)
    // WebKit can reuse the failed module preload after reload (bug 270357) and then reports that second failure.
    if (browserName !== 'webkit') expect(clientErrors).toHaveLength(1)
  })
}

for (const [family, chunk] of [['c', 'interval'], ['d', 'matrix']] as const) {
  test(`@cross-browser ${family} art failure preserves the import error and reloads the current SPA route once`, async ({ page, browserName }) => {
    // A single WebKit page process can stall for seconds on Windows; see playwright.config.ts.
    test.slow(browserName === 'webkit')
    const startupTimeout = browserName === 'webkit' ? 45_000 : 15_000
    let reloads = 0
    let failures = 0
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('request', (request) => {
      if (request.isNavigationRequest() && new URL(request.url()).pathname === `/part/${family}`) reloads++
    })
    await page.addInitScript(() => {
      window.addEventListener('vite:preloadError', (event) => {
        queueMicrotask(() => {
          const cancelled = JSON.parse(sessionStorage.getItem('test:preload-cancelled') || '[]') as boolean[]
          cancelled.push(event.defaultPrevented)
          sessionStorage.setItem('test:preload-cancelled', JSON.stringify(cancelled))
        })
      })
    })
    await page.route(new RegExp(`/assets/${chunk}-[^/]+\\.js$`, 'u'), async (route) => {
      if (reloads === 0) {
        failures++
        await route.fulfill({ status: 503, headers: { 'cache-control': 'no-store' } })
      } else {
        await route.continue()
      }
    })

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    // The prerendered controls become interactive after hydration, independently of home motion.
    const themeToggle = page.getByRole('button', { name: '切换深浅色' })
    await expect.poll(() => themeToggle.evaluate((button: HTMLButtonElement) => {
      if (document.documentElement.dataset.theme === 'light') return true
      button.click()
      return false
    }), { timeout: startupTimeout }).toBe(true)
    const link = page.locator(`nav[aria-label="主导航"] a[href="/part/${family}"]`)
    await link.focus()
    await link.press('Enter')
    await expect(page).toHaveURL(`/part/${family}`)
    await expect.poll(() => failures, { timeout: startupTimeout }).toBeGreaterThan(0)
    await expect.poll(() => reloads, { timeout: startupTimeout }).toBe(1)
    await expect(page.locator('.partcover__art')).toBeVisible({ timeout: startupTimeout })
    await expect(page.locator('.route-announcer')).toContainText(family === 'c' ? '区间 DP' : '矩阵 DP', { timeout: startupTimeout })

    const recovery = await page.evaluate(() => ({
      keys: Object.keys(sessionStorage).filter((key) => key.startsWith('dp:preload-recovery:')),
      cancelled: JSON.parse(sessionStorage.getItem('test:preload-cancelled') || '[]') as boolean[],
    }))
    expect(recovery.keys).toHaveLength(1)
    expect(recovery.keys[0]).toMatch(new RegExp(`:/part/${family}$`, 'u'))
    expect(recovery.cancelled.length).toBeGreaterThan(0)
    expect(recovery.cancelled.every((cancelled) => !cancelled)).toBe(true)
    expect(errors.some((message) => /reading ['"]default['"]/u.test(message))).toBe(false)
    // WebKit can reuse the failed module preload after reload (bug 270357).
    // The persistent-failure case exercises the resulting manual recovery.
    if (browserName !== 'webkit') await expect(page.locator('.error-boundary')).toHaveCount(0)
  })

  test(`@cross-browser ${family} keeps its prerendered lesson and offers retry after a persistent chunk failure`, async ({ page, baseURL, browserName }) => {
    const path = `/part/${family}`
    const origin = 'https://dp.round1.cc'
    const asset = new RegExp(`^/assets/${chunk}-[^/]+\\.js$`, 'u')
    // A single WebKit page process can stall for seconds on Windows; see playwright.config.ts.
    test.slow(browserName === 'webkit')
    const startupTimeout = browserName === 'webkit' ? 45_000 : 15_000
    const clientErrors: unknown[] = []
    let navigationCount = 0
    let chunkFailures = 0
    let blockChunk = true
    let pageViews = 0

    // Exercise the production-only analytics sender, serving every response from the local fixture.
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname === '/api/analytics' && request.method() === 'POST') {
        const payload = request.postDataJSON() as { event: string } | null
        if (payload?.event === 'client_error') clientErrors.push(payload)
        if (payload?.event === 'page_view') pageViews++
        return route.fulfill({ status: 204 })
      }
      if (request.isNavigationRequest() && url.pathname === path) navigationCount++
      if (blockChunk && asset.test(url.pathname)) {
        chunkFailures++
        return route.fulfill({ status: 503, headers: { 'cache-control': 'no-store' } })
      }
      const response = await route.fetch({ url: new URL(url.pathname, baseURL).href, maxRedirects: 0, maxRetries: RESET_RETRIES })
      return route.fulfill({ response })
    })
    await page.addInitScript((useFetch) => {
      // WebKit's request interception does not expose the beacon's Blob body.
      if (useFetch) Object.defineProperty(navigator, 'sendBeacon', { value: () => false })
      sessionStorage.removeItem('test:preload-message')
      window.addEventListener('vite:preloadError', (event) => {
        const { payload } = event as Event & { payload?: unknown }
        if (payload instanceof Error && !sessionStorage.getItem('test:preload-message')) {
          sessionStorage.setItem('test:preload-message', payload.message)
        }
      })
    }, browserName === 'webkit')

    await page.goto(`${origin}${path}`, { waitUntil: 'commit' })
    const retry = page.getByRole('button', { name: '重新加载' })
    await expect(retry).toBeVisible({ timeout: startupTimeout })
    expect(chunkFailures).toBeGreaterThan(0)
    await expect(page.getByRole('heading', { name: family === 'c' ? '区间 DP' : '矩阵 DP', level: 1 })).toBeVisible()
    await expect(page.getByRole('region', { name: '沿状态路径学习' })).toBeVisible()
    expect(navigationCount).toBe(2)

    const originalMessage = await page.evaluate(() => sessionStorage.getItem('test:preload-message'))
    expect(originalMessage).toBeTruthy()
    await expect.poll(() => clientErrors, { timeout: startupTimeout }).toMatchObject([{
      event: 'client_error',
      path,
      metadata: { source: 'startup', recovery: 'exhausted', message: originalMessage?.slice(0, 160) },
    }])

    await retry.click()
    await expect.poll(() => clientErrors, { timeout: startupTimeout }).toHaveLength(2)
    await expect(retry).toBeVisible({ timeout: startupTimeout })
    expect(navigationCount).toBe(3)

    blockChunk = false
    await retry.click()
    await expect.poll(() => pageViews, { timeout: startupTimeout }).toBeGreaterThan(0)
    await expect(page.locator('.partcover__art')).toBeVisible()
    await expect(retry).toHaveCount(0)
    expect(navigationCount).toBe(4)
    expect(clientErrors).toHaveLength(2)
  })
}
