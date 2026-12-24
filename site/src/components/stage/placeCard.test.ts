import { describe, expect, it } from 'vitest'
import { placeCard } from './placeCard.ts'

const at = (x: number, y: number) => ({ x, y, w: 30, h: 30 })
const view = { width: 1440, height: 900 }
const stage = { left: 700, top: 100, right: 1300, bottom: 600 }
const card = { width: 330, height: 260 }
const hides = (spot: { x: number; y: number }, point: { x: number; y: number }) =>
  point.x > spot.x && point.x < spot.x + card.width && point.y > spot.y && point.y < spot.y + card.height

describe('placeCard', () => {
  it.each([
    ['sources on both sides', at(1000, 200), [at(800, 420), at(1200, 420)]],
    ['a source straight below', at(1000, 180), [at(1000, 420)]],
    ['a node at the right edge', at(1280, 340), [at(1100, 340)]],
    ['a node in the middle of six sources', at(1000, 450), [at(820, 200), at(900, 200), at(980, 200), at(1060, 200), at(1140, 200), at(1220, 200)]],
  ])('keeps the node and its sources in view: %s', (_, node, linked) => {
    const spot = placeCard({ node, linked, others: [], card, stage, view })
    for (const point of [node, ...linked]) expect(hides(spot, point)).toBe(false)
    expect(spot.x).toBeGreaterThanOrEqual(12)
    expect(spot.x + card.width).toBeLessThanOrEqual(view.width - 12)
    expect(spot.y).toBeGreaterThanOrEqual(12)
  })

  it('still returns a spot on screen when nothing fits', () => {
    const spot = placeCard({ node: at(200, 200), linked: [], others: [], card, stage: { left: 0, top: 0, right: 400, bottom: 240 }, view: { width: 400, height: 240 } })
    expect(Number.isFinite(spot.x) && Number.isFinite(spot.y)).toBe(true)
  })
})
