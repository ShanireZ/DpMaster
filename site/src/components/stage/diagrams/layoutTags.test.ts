import { describe, expect, it } from 'vitest'
import { seeded } from '../heroModels.ts'
import { layoutTags } from './layoutTags.ts'
import type { TagBox, TagSide } from './layoutTags.ts'

const frame = { width: 340, height: 280 }
const tag = (x: number, y: number, side: TagSide, width = 60, last?: TagSide): TagBox => ({ at: { x, y, w: 14, h: 14 }, width, height: 20, side, last })

function check(tags: TagBox[]): void {
  const places = layoutTags(tags, frame)
  places.forEach((a, i) => {
    expect(a.x - tags[i].width / 2).toBeGreaterThanOrEqual(0)
    expect(a.x + tags[i].width / 2).toBeLessThanOrEqual(frame.width)
    expect(a.y - 10).toBeGreaterThanOrEqual(0)
    expect(a.y + 10).toBeLessThanOrEqual(frame.height)
    for (let k = i + 1; k < places.length; k++) {
      const b = places[k]
      const apart = Math.abs(a.x - b.x) >= (tags[i].width + tags[k].width) / 2 || Math.abs(a.y - b.y) >= 20
      expect(apart, `${i} 與 ${k} 相疊`).toBe(true)
    }
  })
}

describe('layoutTags', () => {
  it('有空位時就貼在指定的一側', () => {
    const [place] = layoutTags([tag(170, 140, 'down')], frame)
    expect(place).toMatchObject({ x: 170, side: 'down' })
    expect(place.y).toBeGreaterThan(154)
  })

  it('壓在零件上的字先放，不會被旁邊的字擠走', () => {
    const [, on] = layoutTags([tag(100, 100, 'right'), tag(150, 100, 'on', 20)], frame)
    expect(on).toEqual({ x: 150, y: 100, side: 'on' })
  })

  it('大零件蓋過整張圖時，該壓在零件上的字仍然留在零件上', () => {
    const big: TagBox = { at: { x: 170, y: 140, w: 160, h: 130 }, width: 60, height: 20, side: 'up' }
    expect(layoutTags([big, tag(90, 100, 'on', 20)], frame)[1]).toEqual({ x: 90, y: 100, side: 'on' })
  })

  it('指定的一側放不下才換邊，換過就留在那側；有空位便回來', () => {
    expect(layoutTags([tag(170, 6, 'up', 60, 'right')], frame)[0].side).toBe('right')
    expect(layoutTags([tag(170, 6, 'up', 60, 'down')], frame)[0].side).toBe('down')
    expect(layoutTags([tag(170, 140, 'up', 60, 'down')], frame)[0].side).toBe('up')
  })

  it('零件擠在一起或貼著框邊，字仍然不相疊也不出框', () => {
    const random = seeded(7)
    for (let round = 0; round < 200; round++) {
      check(Array.from({ length: 12 }, () => tag(
        random() * 340, random() * 280, (['on', 'up', 'down', 'left', 'right'] as const)[Math.floor(random() * 5)], 20 + random() * 70,
      )))
    }
  })
})
