import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { LOCALES, localizedPath } from '../../src/i18n/locales.ts'
import { collectProblems } from './console.ts'

/** 每種語言都看的頁面：首頁、題目索引、家族頁，和圖、推演、程式都多的課。 */
const ROUTES = ['/', '/problems', '/part/c', '/part/a/01', '/part/d/matpow', '/part/g/tsp']

const overflowing = (page: Page) => page.evaluate(() => {
  const width = document.documentElement.clientWidth
  return document.documentElement.scrollWidth <= width
    ? []
    : [...document.querySelectorAll<HTMLElement>('main *, header *')]
      .filter((element) => element.getBoundingClientRect().right > width + 1)
      .slice(0, 5)
      .map((element) => `${element.tagName}.${element.className} ${element.textContent?.slice(0, 40)}`)
})

test('the headline on the home page is never cut off', async ({ page }) => {
  for (const { id, prefix } of LOCALES) {
    for (const width of [390, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(localizedPath('/', prefix))
      const cut = await page.locator('.home-hero__line > span').evaluateAll((lines) => (
        lines.filter((line) => line.scrollWidth > line.clientWidth + 1).map((line) => line.textContent)))
      expect(cut, `${id} ${width}`).toEqual([])
    }
  }
})

for (const locale of LOCALES) {
  test(`${locale.id}: pages fit a phone, name their language and stay quiet`, async ({ page }) => {
    test.setTimeout(90_000)
    const problems = collectProblems(page)
    await page.setViewportSize({ width: 390, height: 844 })
    for (const route of ROUTES) {
      await page.goto(localizedPath(route, locale.prefix))
      await expect(page.locator('html')).toHaveAttribute('lang', locale.lang)
      await expect(page.locator('h1')).toBeVisible()
      expect(await overflowing(page), `${locale.id} ${route}`).toEqual([])
    }
    expect(problems).toEqual([])
  })
}

test('the switch at the top right keeps the lesson and the section', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/part/b/lis')
  const button = page.locator('.language__button')
  const box = (await button.boundingBox())!
  expect(box.x).toBeGreaterThan(1280 * 0.7)
  expect(box.y).toBeLessThan(80)

  const third = page.locator('h2.section-title').nth(2)
  await third.evaluate((heading) => window.scrollTo({ top: heading.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' }))
  await button.click()
  await page.getByRole('link', { name: 'English' }).click()
  await expect(page).toHaveURL(/\/en\/part\/b\/lis#section-3$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect.poll(async () => {
    const top = await page.locator('h2.section-title').nth(2).evaluate((heading) => heading.getBoundingClientRect().top)
    return top > -20 && top < 400
  }).toBe(true)

  await page.locator('.sidebar').getByRole('link').first().click()
  await expect(page).toHaveURL(/\/en(\/|$)/)
})

test('no language is chosen for the reader', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'fr-FR' })
  const page = await context.newPage()
  await page.goto('/part/a/01')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await page.getByRole('link', { name: 'Lire en français' }).click()
  await expect(page).toHaveURL(/\/fr\/part\/a\/01/)
  await context.close()
})

test('the language suggestion never covers the hint beside the model on a phone', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  await page.goto('/es')
  const offer = page.locator('.language__offer')
  const hint = page.locator('.home-hero > .stage-tools span')
  await expect(offer).toBeVisible()
  await expect(hint).toBeAttached()
  await expect(hint).toBeHidden()
  await offer.getByRole('button').click()
  await expect(hint).toBeVisible()
  await context.close()
})

test('controls on a touch screen are at least 44px tall', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  for (const route of ['/problems', '/part/b/lis']) {
    await page.goto(route)
    const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('header button, main button')]
      .filter((element) => element.checkVisibility() && element.getBoundingClientRect().height > 0)
      .filter((element) => element.getBoundingClientRect().height < 43.5)
      .map((element) => `${element.className} ${Math.round(element.getBoundingClientRect().height)} ${element.textContent?.slice(0, 20)}`))
    expect(small, route).toEqual([])
  }
  await context.close()
})

test('an unknown address inside a language answers in that language', async ({ page }) => {
  for (const { prefix, lang } of LOCALES) {
    const response = await page.goto(`${prefix}/part/d/no-such-lesson`)
    expect(response?.status()).toBe(404)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
  }
})
