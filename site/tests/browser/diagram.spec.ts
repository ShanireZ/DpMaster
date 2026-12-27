import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { centre } from './centre.ts'
import { collectProblems } from './console.ts'
import { FAMILIES, LESSON_PAGES } from './lessonPages.ts'
import { refuseWebGL } from './webgl.ts'

const find = (page: Page, id: string) => page.locator(`.diagram[data-diagram="${id}"]`)

async function show(page: Page, id: string) {
  const diagram = find(page, id)
  await centre(page, diagram)
  await expect(diagram, id).toHaveAttribute('data-stage', 'ready', { timeout: 15_000 })
  return diagram
}

/** 字有沒有相疊、出框，以及與自己底色的對比。 */
const readTags = (page: Page, id: string) => find(page, id).evaluate((root) => {
  const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const luminance = (color: string) => {
    pixel.clearRect(0, 0, 1, 1)
    pixel.fillStyle = color
    pixel.fillRect(0, 0, 1, 1)
    const [r, g, b] = [...pixel.getImageData(0, 0, 1, 1).data].map((channel) => {
      const value = channel / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const outer = root.getBoundingClientRect()
  const tags = [...root.querySelectorAll<HTMLElement>('.diagram__tag')].map((tag) => {
    const style = getComputedStyle(tag)
    const [ink, back] = [luminance(style.color), luminance(tag.dataset.bare === undefined ? style.backgroundColor : style.webkitTextStrokeColor)]
    return { text: tag.textContent, box: tag.getBoundingClientRect(), shown: tag.dataset.shown, contrast: (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05) }
  })
  const wrong: string[] = []
  tags.forEach((tag, i) => {
    const { box } = tag
    if (tag.shown !== 'true') wrong.push(`${tag.text} 沒出現`)
    if (tag.contrast < 4.5) wrong.push(`${tag.text} 對比 ${tag.contrast.toFixed(2)}`)
    if (box.left < outer.left - 1 || box.right > outer.right + 1 || box.top < outer.top - 1 || box.bottom > outer.bottom + 1) wrong.push(`${tag.text} 出框`)
    for (const other of tags.slice(i + 1)) {
      if (box.left < other.box.right - 1 && other.box.left < box.right - 1 && box.top < other.box.bottom - 1 && other.box.top < box.bottom - 1) wrong.push(`${tag.text} 壓到 ${other.text}`)
    }
  })
  return { count: tags.length, wrong }
})

for (const { route, figures } of LESSON_PAGES) {
  for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
    test(`${route}, ${name}: every label is readable, apart and inside its picture in both themes`, async ({ page }) => {
      test.setTimeout(60_000)
      const problems = collectProblems(page)
      await page.addInitScript(() => localStorage.setItem('dp-master-theme', 'light'))
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize(viewport)
      await page.goto(route)
      await expect(page.locator('.diagram'), route).toHaveCount(Object.keys(figures).length)
      for (const [id, nodes] of Object.entries(figures)) {
        await show(page, id)
        for (const theme of ['light', 'dark']) {
          await page.evaluate((value) => { document.documentElement.dataset.theme = value }, theme)
          await expect.poll(async () => (await readTags(page, id)).wrong, { message: `${id} ${theme}` }).toEqual([])
          expect((await readTags(page, id)).count).toBe(nodes().filter((node) => node.tag).length)
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), route).toBeLessThanOrEqual(1)
      expect(problems).toEqual([])
    })
  }

  test(`${route}: clicking a labelled piece explains it in every diagram`, async ({ page }) => {
    test.setTimeout(60_000)
    const problems = collectProblems(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route)
    for (const [id, build] of Object.entries(figures)) {
      const diagram = await show(page, id)
      const names = build().map((node) => node.name)
      const canvas = (await diagram.locator('.stage-canvas').boundingBox())!
      const card = page.locator('.node-card')
      let answered = 0
      // 由右下往左上點；只要點得中，卡片寫的就必須是這張圖的節點。
      search: for (let row = 0.8; row > 0.15; row -= 0.1) {
        for (let column = 0.85; column > 0.12; column -= 0.08) {
          await page.mouse.click(canvas.x + canvas.width * column, canvas.y + canvas.height * row)
          await page.waitForTimeout(40)
          if (await card.count() === 0) continue
          expect(names, id).toContain(await card.locator('.node-card__name').innerText())
          await page.keyboard.press('Escape')
          await expect(card).toHaveCount(0)
          if (++answered === 3) break search
        }
      }
      expect(answered, `${id} 有零件回應`).toBeGreaterThan(0)
    }
    expect(problems).toEqual([])
  })
}

for (const { family, pages } of FAMILIES) {
  test(`${family}: without WebGL every diagram falls back to its line drawing`, async ({ page }) => {
    test.setTimeout(90_000)
    await refuseWebGL(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const { route, figures } of pages) {
      await page.goto(route)
      for (const id of Object.keys(figures)) {
        const diagram = find(page, id)
        await diagram.scrollIntoViewIfNeeded()
        await expect(diagram).toHaveAttribute('data-stage', 'failed', { timeout: 15_000 })
        await expect(diagram.locator('svg, img, table').first()).toBeVisible()
        await expect(diagram.locator('canvas, .diagram__tag')).toHaveCount(0)
      }
    }
  })
}

test('a diagram waits for its reader, plays once and rests', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/part/a/01')
  const last = (id: string) => find(page, id).locator('.diagram__tag[data-node="3"]')
  const canvas = find(page, 'a/decision').locator('.stage-canvas')
  // 記住現在的畫面；之後看最多差多少。同一張圖重畫，顯示卡偶爾會有幾個像素差 1，不算變了。
  const read = (keep: boolean) => canvas.evaluate((element: HTMLCanvasElement, keep) => {
    const copy = document.createElement('canvas')
    copy.width = element.width
    copy.height = element.height
    const context = copy.getContext('2d', { willReadFrequently: true })!
    context.drawImage(element, 0, 0)
    const { data } = context.getImageData(0, 0, copy.width, copy.height)
    const store = window as unknown as { kept: Uint8ClampedArray }
    if (keep) store.kept = data
    if (store.kept.length !== data.length) return 255
    return data.reduce((most, value, index) => Math.max(most, Math.abs(value - store.kept[index])), 0)
  }, keep)
  const remember = () => read(true)
  const change = () => read(false)
  const SAME = 2
  await show(page, 'a/decision')
  await expect(last('a/decision')).toBeVisible()
  await remember()
  await expect.poll(change).toBeGreaterThan(SAME)
  await page.waitForTimeout(6500)
  await remember()
  await page.waitForTimeout(900)
  expect(await change()).toBeLessThanOrEqual(SAME)
  // 捲走再回來不重播，只有角落的按鈕會。
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.waitForTimeout(300)
  await show(page, 'a/decision')
  await page.waitForTimeout(400)
  expect(await change()).toBeLessThanOrEqual(SAME)
  await find(page, 'a/decision').getByRole('button', { name: '重播动画' }).click()
  await page.waitForTimeout(700)
  expect(await change()).toBeGreaterThan(SAME)
})
