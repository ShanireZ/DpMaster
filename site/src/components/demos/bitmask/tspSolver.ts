import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { formatBitmask } from '../../../algorithms/bitmask-tsp/index.ts'
import { recordBitmaskTsp } from '../../../algorithms/bitmask-tsp/internal.ts'

export function maskBits(mask: number, width: number): string {
  return formatBitmask(mask, width)
}

/** 一列一個集合；不含起點的集合到不了，不列出來。 */
export function tspHamilton(n: number, distances: number[][], points: { x: number; y: number }[] = []): VizModel {
  if (n !== distances.length) throw new RangeError('TSP point count must match the distance matrix')
  const run = recordBitmaskTsp(distances)
  const rows = 1 << (n - 1)
  const table = Array.from({ length: rows }, () => Array<number | null>(n).fill(null))
  /** 走到這個狀態的最短順序。 */
  const routes = new Map<string, number[]>([[key(0, 0), [0]]])
  table[0][0] = 0
  const snapshot = () => table.map((row) => row.slice())
  const settled = (): Record<string, CellState> => {
    const states: Record<string, CellState> = {}
    table.forEach((row, r) => row.forEach((value, c) => { if (value !== null) states[key(r, c)] = 'settled' }))
    return states
  }
  const stand = (route: number[], next: { to: number; better: boolean } | null) =>
    points.length > 0 ? { prop: { kind: 'map' as const, points, route, next } } : {}
  const frames: Frame[] = [{
    values: snapshot(),
    states: { ...settled(), [key(0, 0)]: 'chosen' },
    ...stand([0], null),
    caption: `<b>起点</b>：dp[${maskBits(1, n)}][0]=0，只走过点 0，停在点 0。`,
    formula: 'dp[\\{0\\}][0]=0',
  }]
  for (const event of run.events) {
    const from = { r: event.mask >> 1, c: event.from }
    const to = { r: event.nextMask >> 1, c: event.to }
    const route = routes.get(key(from.r, from.c))!
    if (event.updated) {
      table[to.r][to.c] = event.value
      routes.set(key(to.r, to.c), [...route, event.to])
    }
    const arrows: Arrow[] = [{ from, to, kind: event.updated ? 'chosen' : 'source' }]
    frames.push({
      values: snapshot(),
      states: { ...settled(), [key(from.r, from.c)]: 'source', [key(to.r, to.c)]: 'current' },
      active: to,
      arrows,
      ...stand(route, { to: event.to, better: event.updated }),
      caption: `从 dp[${maskBits(event.mask, n)}][${event.from}]=<b>${event.base}</b> 走向点 <b>${event.to}</b>：候选 ${event.base}+${event.edge}=<b>${event.candidate}</b>。${event.updated ? '比原来的小，更新。' : `已有的 ${event.value} 不比它大，不更新。`}`,
      formula: `dp[S\\cup\\{${event.to}\\}][${event.to}]=\\min(\\cdot,${event.candidate})`,
    })
  }
  const best = routes.get(key(rows - 1, run.result.end))!
  frames.push({
    values: snapshot(),
    states: { ...settled(), [key(rows - 1, run.result.end)]: 'chosen' },
    ...stand(best, null),
    caption: `走遍 ${n} 个点，最短路程是 <b>${run.result.distance}</b>，路线是 ${best.join(' → ')}。`,
    formula: `\\min_i dp[2^${n}-1][i]=${run.result.distance}`,
  })
  return {
    rows,
    cols: n,
    cell: n > 4 ? 44 : 52,
    rowHeaderLabels: Array.from({ length: rows }, (_, r) => maskBits(r * 2 + 1, n)),
    colHeaderLabels: Array.from({ length: n }, (_, node) => `停在${node}`),
    frames,
  }
}
