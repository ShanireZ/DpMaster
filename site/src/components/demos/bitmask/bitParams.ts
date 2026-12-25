import { solveBitmaskTsp } from '../../../algorithms/bitmask-tsp/index.ts'
import type { BitmaskCoverChoice } from '../../../algorithms/bitmask-cover/index.ts'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'

/* ---------- 走遍所有點 ---------- */

export interface MapPoint {
  x: number
  y: number
}
export const SPAN = 7
export const TOUR_EXAMPLES: ConsoleExample<MapPoint[]>[] = [
  { name: '四个点', value: [{ x: 1, y: 1 }, { x: 5, y: 2 }, { x: 4, y: 6 }, { x: 1, y: 5 }] },
  { name: '先近后远会绕路', value: [{ x: 3, y: 3 }, { x: 4, y: 3 }, { x: 1, y: 3 }, { x: 7, y: 3 }] },
  { name: '五个点', value: [{ x: 0, y: 0 }, { x: 6, y: 1 }, { x: 3, y: 3 }, { x: 7, y: 6 }, { x: 1, y: 6 }] },
]
export const randomTour = (): MapPoint[] => {
  const points: MapPoint[] = []
  const count = between(4, 5)
  while (points.length < count) {
    const point = { x: between(0, SPAN), y: between(0, SPAN) }
    if (!points.some(({ x, y }) => x === point.x && y === point.y)) points.push(point)
  }
  return points
}
/** 曼哈頓距離：整數、能心算。 */
export const distances = (points: readonly MapPoint[]) => points.map((a) => points.map((b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)))
/** 閉環：停在任何一點後，都要補上回起點的那一段。 */
export function closedTour(dist: readonly (readonly number[])[]): number {
  const last = solveBitmaskTsp(dist).table.at(-1)!
  return Math.min(...last.map((length, i) => length + dist[i][0]))
}

/* ---------- 集合覆蓋 ---------- */

export const ELEMENTS = 4
export const COVER_EXAMPLES: ConsoleExample<BitmaskCoverChoice[]>[] = [
  { name: '两个拼起来更省', value: [{ cover: 0b0011, cost: 2 }, { cover: 0b1100, cost: 2 }, { cover: 0b1111, cost: 5 }] },
  { name: '一个全包更省', value: [{ cover: 0b0011, cost: 4 }, { cover: 0b1100, cost: 3 }, { cover: 0b1111, cost: 5 }] },
  { name: '互相重叠', value: [{ cover: 0b0111, cost: 3 }, { cover: 0b1110, cost: 4 }, { cover: 0b1001, cost: 2 }] },
  { name: '元素 3 没人管', value: [{ cover: 0b0011, cost: 2 }, { cover: 0b0110, cost: 1 }, { cover: 0b0101, cost: 3 }] },
]
export const randomCover = (): BitmaskCoverChoice[] => list(3, () => ({ cover: between(1, 15), cost: between(1, 9) }))

/* ---------- 枚舉子集 ---------- */

export const SUBSET_EXAMPLES: ConsoleExample<number>[] = [
  { name: '母集 1011', value: 0b1011 },
  { name: '只有两个元素', value: 0b0101 },
  { name: '四个全在', value: 0b1111 },
]

/* ---------- 插頭 ---------- */

const full = (rows: number, cols: number, blocked: [number, number][] = []) =>
  list(rows, (r) => list(cols, (c) => (blocked.some(([row, col]) => row === r && col === c) ? 0 : 1)))
export const PLUG_EXAMPLES: ConsoleExample<number[][]>[] = [
  { name: '3×4 空网格', value: full(3, 4) },
  { name: '中间挖掉一格', value: full(3, 3, [[1, 1]]) },
  { name: '4×4，有 6 种', value: full(4, 4) },
  { name: '4×5 带两个障碍', value: full(4, 5, [[0, 0], [0, 1]]) },
  { name: '3×3 铺不成', value: full(3, 3) },
]
export const randomPlug = (): number[][] => {
  const [rows, cols] = [between(3, 5), between(3, 5)]
  return full(rows, cols, list(between(0, 3), () => [between(0, rows - 1), between(0, cols - 1)]))
}
