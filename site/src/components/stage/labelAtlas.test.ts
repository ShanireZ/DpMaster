import { beforeEach, expect, it, vi } from 'vitest'
import { LabelAtlas } from './kit.ts'

/** jsdom 沒有畫布：只記下哪個字寫在哪一格、哪一格被清掉。 */
const cells = new Map<string, string>()

beforeEach(() => {
  cells.clear()
  let at = '0,0'
  const context = {
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    translate: (x: number, y: number) => { at = `${x},${y}` },
    measureText: () => ({ width: 10 }),
    clearRect: () => cells.delete(at),
    fillText: (text: string) => cells.set(at, (cells.get(at) ?? '') + text),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as null)
})

const drawnAt = (index: number) => cells.get(`${(index % 10) * 96},${Math.floor(index / 10) * 64}`)

it('shows every string as itself, however many values a reader tries', () => {
  const atlas = new LabelAtlas(20)
  for (let frame = 0; frame < 60; frame++) {
    atlas.begin()
    const shown = Array.from({ length: 12 }, (_, i) => `${frame * 5 + i}`)
    const slots = shown.map((text) => atlas.slot(text))
    expect(slots.map(drawnAt)).toEqual(shown)
  }
})

it('keeps the slot of a string that stays on screen', () => {
  const atlas = new LabelAtlas(10)
  atlas.begin()
  const kept = atlas.slot('kept')
  for (let frame = 0; frame < 40; frame++) {
    atlas.begin()
    expect(atlas.slot('kept')).toBe(kept)
    atlas.slot(`${frame}`)
  }
  expect(drawnAt(kept)).toBe('kept')
})
