import { solveMixedKnapsack } from '../../../../algorithms/knapsack-mixed/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = { items: [{ w: 2, v: 3 }, { w: 3, v: 5 }], capacity: 9 }

/** f[0..m]：每種都可以取任意多件。 */
export const best = (items: readonly { w: number; v: number }[] = DATA.items) =>
  solveMixedKnapsack(items.map((item) => ({ kind: 'complete' as const, ...item })), DATA.capacity).values

/** 每一格最後由哪一件補上；沒有就是 -1。 */
export const last = () => {
  const f = best()
  return f.map((value, j) => DATA.items.findIndex(({ w, v }) => j >= w && f[j - w] + v === value))
}

function top(): StageNode[] {
  const f = best()
  const chosen = last()
  return f.map((value, j) => node(`f[${j}]`, value, j === 0
    ? '空背包，价值 0。'
    : chosen[j] < 0 ? '两种物品都放不下。' : `最后放进去的是物品 ${chosen[j] + 1}。它的来源在同一行，那里可能已经装过它，所以能再装一次。`,
  chosen[j] < 0 ? [`f[${j}] = 0`] : [
    `f[${j}] = max(${DATA.items.filter(({ w }) => j >= w).map(({ w, v }) => `f[${j - w}] + ${v}`).join(', ')})`,
    `= max(${DATA.items.filter(({ w }) => j >= w).map(({ w, v }) => `${f[j - w]} + ${v}`).join(', ')}) = ${value}`,
  ], DATA.items.flatMap(({ w, v }, i) => (j >= w ? [from(j - w, `放物品 ${i + 1}：f[${j - w}] = ${f[j - w]}，再加 ${v}`, i === chosen[j])] : []))))
}

function setup(): StageNode[] {
  const { items, capacity } = DATA
  return [
    ...items.map(({ w, v }, i) => {
      const most = Math.floor(capacity / w)
      return tagged(node(`物品 ${i + 1}`, '×∞', `要多少有多少。只拿它的话，容量 ${capacity} 装得下 ${most} 件。`, [`w = ${w}`, `v = ${v}`, `${most} × ${v} = ${most * v}`]), `w=${w} v=${v} ×∞`, 'up')
    }),
    tagged(node('背包', `容量 ${capacity}`, '限制只来自容量，不来自件数。', [`Σ w ≤ ${capacity}`]), `容量 m=${capacity}`, 'up', 'accent'),
  ]
}

function reuse(): StageNode[] {
  return [
    tagged(node('f[i−1][j−w]', undefined, '上一行：还没考虑第 i 种，里面一定没有它。'), 'f[i−1][j−w]', 'up'),
    tagged(node('f[i−1][j]', undefined, '不取第 i 种，原样照搬。'), 'f[i−1][j]', 'up'),
    tagged(node('01 背包 f[i][j]', undefined, '取的来源在上一行，所以第 i 件至多装一次。', ['f[i][j] = max(f[i−1][j], f[i−1][j−w] + v)'], [from(0, '取：来自上一行'), from(1, '不取', false)]), '01：看上一行', 'down', 'source'),
    tagged(node('f[i−1][j]', undefined, '不取第 i 种，原样照搬。'), 'f[i−1][j]', 'up'),
    tagged(node('f[i][j−w]', undefined, '本行：第 i 种已经考虑过，里面可能已经装了它。'), 'f[i][j−w]', 'down'),
    tagged(node('完全背包 f[i][j]', undefined, '取的来源就在本行，所以同一种能一件接一件地装。', ['f[i][j] = max(f[i−1][j], f[i][j−w] + v)'], [from(4, '取：来自本行'), from(3, '不取', false)]), '完全：看本行', 'down', 'chosen'),
  ]
}

export const NODES = { top, setup, reuse }
