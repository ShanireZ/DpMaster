import { expect, test } from '@playwright/test'

test('lesson atlas stays interactive, console-clean, and contained on desktop and mobile', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text())
  })
  page.on('pageerror', (error) => runtimeErrors.push(error.message))

  await page.goto('/part/a/01')

  await expect(page.locator('.typehead h1')).toHaveText('01 背包')
  await expect(page.locator('.typehead__glyph')).toBeVisible()
  await expect(page.locator('.lesson-outline--desktop')).toBeVisible()
  await expect(page.locator('.lesson-outline--desktop a[aria-current="location"]')).toHaveCount(1)

  const firstDemo = page.locator('.demo-console').first()
  await firstDemo.locator('.playback__primary').click()
  await expect(firstDemo.locator('td[aria-current="step"]')).toHaveCount(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.lesson-outline--mobile')).toBeVisible()
  await expect(page.locator('.lesson-outline--desktop')).toBeHidden()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  ).toBe(true)

  expect(runtimeErrors).toEqual([])
})

test('code arrives already coloured, without waiting for a script', async ({ request }) => {
  const html = await (await request.get('/part/a/01')).text()
  expect(html).toMatch(/<pre[^>]* class="codeblock__code[^"]*"><code><span class="tok-pre">#include<\/span> <span class="tok-str">&lt;iostream&gt;<\/span>/)
})

test('reading pages keep text at 12px or more, step headings one level at a time, and open with one question', async ({ page }) => {
  for (const route of ['/', '/part/a', '/part/a/01', '/part/d/grid', '/part/g/board', '/method', '/problems']) {
    await page.goto(route)
    await expect(page.locator('h1').first()).toBeVisible()
    const found = await page.evaluate(() => {
      const small = new Set<string>()
      const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const element = text.parentElement!
        if (!text.textContent!.trim() || element.closest('svg, .katex, sup, sub') || !element.checkVisibility()) continue
        if (parseFloat(getComputedStyle(element).fontSize) < 12) small.add(`${element.className || element.tagName}`)
      }
      const headings = [...document.querySelectorAll('main :is(h1, h2, h3, h4, h5, h6)')]
      const levels = headings.map((heading) => Number(heading.tagName[1]))
      const size = (selector: string) => Math.max(0, ...[...document.querySelectorAll(selector)].map((heading) => parseFloat(getComputedStyle(heading).fontSize)))
      return {
        small: [...small],
        skipped: headings.flatMap((heading, i) => (i > 0 && levels[i] > levels[i - 1] + 1 ? [heading.textContent] : [])),
        // 首頁的家族大標刻意大過標語。
        titleLeads: location.pathname === '/' || size('main h1') >= size('main .lesson h2'),
        questions: document.querySelectorAll('.lesson-question').length,
      }
    })
    expect(found, route).toEqual({ small: [], skipped: [], titleLeads: true, questions: /^\/part\/.\/./.test(route) ? 1 : 0 })
  }
})
