import type { Spot } from './kit.ts'

export interface CardLayout {
  node: Spot
  /** 來源：和節點一樣必須看得見。 */
  linked: readonly Spot[]
  others: readonly Spot[]
  card: { width: number; height: number }
  stage: { left: number; top: number; right: number; bottom: number }
  view: { width: number; height: number }
}

const EDGE = 12
const STEP = 20
const GAP = 14
/** 拱這類零件的外框大半是空的，只護住中心一帶。 */
const REACH = 56

/** 在畫面附近找一個位置：先不蓋住節點與來源，再不離太遠，最後才少蓋其他零件與畫外的文字。 */
export function placeCard({ node, linked, others, card, stage, view }: CardLayout): { x: number; y: number } {
  const covered = (x: number, y: number, spot: Spot) => {
    const halfWidth = Math.min(spot.w, REACH) + GAP
    const halfHeight = Math.min(spot.h, REACH) + GAP
    const wide = Math.min(x + card.width, spot.x + halfWidth) - Math.max(x, spot.x - halfWidth)
    const high = Math.min(y + card.height, spot.y + halfHeight) - Math.max(y, spot.y - halfHeight)
    return wide <= 0 || high <= 0 ? 0 : (wide * high) / (4 * halfWidth * halfHeight)
  }
  const left = Math.max(EDGE, stage.left - card.width * 0.8)
  const right = Math.min(view.width - EDGE, stage.right + card.width) - card.width
  const top = Math.max(EDGE, stage.top)
  const bottom = Math.max(top, Math.min(view.height - EDGE, stage.bottom + card.height * 0.5) - card.height)
  let best = { x: Math.max(EDGE, right), y: top }
  let least = Infinity
  for (let y = top; y <= bottom; y += STEP) {
    for (let x = left; x <= right; x += STEP) {
      const away = Math.hypot(
        Math.max(x - node.x, 0, node.x - x - card.width),
        Math.max(y - node.y, 0, node.y - y - card.height),
      )
      const outside = Math.max(0, stage.left - x) + Math.max(0, x + card.width - stage.right) + Math.max(0, y + card.height - stage.bottom)
      const cost = covered(x, y, node) * 4000
        + linked.reduce((sum, spot) => sum + covered(x, y, spot), 0) * 1500
        + others.reduce((sum, spot) => sum + covered(x, y, spot), 0) * 24
        + away + outside * 0.5
      if (cost < least) {
        least = cost
        best = { x, y }
      }
    }
  }
  return best
}
