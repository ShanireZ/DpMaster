import { expect, test } from '@playwright/test'

test('@cross-browser a page in a test cannot reach the live site', async ({ page }) => {
  await page.goto('/404.html')
  const reached = await page.evaluate(() => fetch('https://dp.round1.cc/robots.txt', { mode: 'no-cors' }).then(() => true, () => false))
  expect(reached).toBe(false)
  expect(await page.evaluate(() => fetch('/robots.txt').then((response) => response.ok))).toBe(true)
})
