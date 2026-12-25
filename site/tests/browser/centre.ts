import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** 把元素捲到視窗中央。遠處的段落捲到才排版，版面會往下推，所以重複對準到位置穩定為止。 */
export async function centre(page: Page, target: Locator) {
  await expect(async () => {
    await target.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.waitForTimeout(120)
    const { y, height } = (await target.boundingBox())!
    expect(Math.abs(y + height / 2 - page.viewportSize()!.height / 2)).toBeLessThan(40)
  }).toPass({ timeout: 10_000 })
}
