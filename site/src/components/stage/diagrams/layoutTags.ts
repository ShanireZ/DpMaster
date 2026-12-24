import type { Spot } from '../kit.ts'

export type TagSide = 'on' | 'up' | 'down' | 'left' | 'right'

export interface TagBox {
  /** 所貼零件的中心與半寬半高（框內 CSS 像素）。 */
  at: Spot
  width: number
  height: number
  side: TagSide
  /** 上一影格落在哪一側；指定側放不下時優先留在原處，字才不會來回跳。 */
  last?: TagSide
}

export interface TagPlace {
  /** 文字中心。 */
  x: number
  y: number
  side: TagSide
}

const SIDES: readonly TagSide[] = ['up', 'down', 'right', 'left']
const GAPS = [3, 12, 24, 40]
const EDGE = 2
/** 兩段字之間至少留的空隙。 */
const AIR = 3

type Rect = { x: number; y: number; w: number; h: number }

/** 兩段區間相交多長；一段完全落在另一段裡時，就是短的那段。 */
const shared = (apart: number, a: number, b: number) => Math.max(0, Math.min(2 * a, 2 * b, a + b - Math.abs(apart)))
const overlap = (a: Rect, b: Rect) => shared(a.x - b.x, a.w, b.w) * shared(a.y - b.y, a.h, b.h)

/**
 * 每段字貼著自己的零件，互不相疊，也不出框。先放必須壓在零件上的，再放其餘的：
 * 先試指定的一側，擠不下才換邊、離遠，最後在全框裡找最近的空位。
 */
export function layoutTags(tags: readonly TagBox[], frame: { width: number; height: number }): TagPlace[] {
  const places: TagPlace[] = Array.from(tags, () => ({ x: 0, y: 0, side: 'on' }))
  const taken: Rect[] = []
  const pieces = tags.map(({ at }) => ({ x: at.x, y: at.y, w: at.w * 0.7, h: at.h * 0.7 }))
  const order = tags.map((_, i) => i).toSorted((a, b) => Number(tags[b].side === 'on') - Number(tags[a].side === 'on'))
  for (const i of order) {
    const { at, width, height, side, last } = tags[i]
    const [w, h] = [width / 2, height / 2]
    const inside = (x: number, y: number): Rect => ({
      x: Math.max(w + EDGE, Math.min(frame.width - w - EDGE, x)),
      y: Math.max(h + EDGE, Math.min(frame.height - h - EDGE, y)),
      w: w + AIR / 2,
      h: h + AIR / 2,
    })
    const free = (rect: Rect) => taken.every((other) => overlap(rect, other) === 0)
    let best: (Rect & { side: TagSide }) | null = null
    let least = Infinity
    const consider = (rect: Rect, at2: TagSide, cost: number) => {
      if (cost >= least || !free(rect)) return
      const total = cost + pieces.reduce((sum, piece, k) => (k === i ? sum : sum + overlap(rect, piece) / (4 * rect.w * rect.h)), 0) * 22
      if (total >= least) return
      least = total
      best = { ...rect, side: at2 }
    }
    if (side === 'on') consider(inside(at.x, at.y), 'on', -1000)
    for (const next of SIDES) {
      // 指定的一側有空就回去；非換邊不可時，優先留在上一影格那側。
      const turn = next === side ? 0 : next === last ? 6 : 14
      for (const gap of GAPS) {
        const x = next === 'left' ? at.x - at.w - gap - w : next === 'right' ? at.x + at.w + gap + w : at.x
        const y = next === 'up' ? at.y - at.h - gap - h : next === 'down' ? at.y + at.h + gap + h : at.y
        const rect = inside(x, y)
        // 被框邊推回來的位置會壓到自己的零件，算作離遠了。
        consider(rect, next, turn + gap + Math.hypot(rect.x - x, rect.y - y) * 0.8)
      }
    }
    if (!best) {
      for (let y = h + EDGE; y <= frame.height - h - EDGE; y += 6) {
        for (let x = w + EDGE; x <= frame.width - w - EDGE; x += 8) consider(inside(x, y), side, 60 + Math.hypot(x - at.x, y - at.y))
      }
    }
    const spot: Rect & { side: TagSide } = best ?? { ...inside(at.x, at.y), side }
    taken.push(spot)
    places[i] = { x: spot.x, y: spot.y, side: spot.side }
  }
  return places
}
