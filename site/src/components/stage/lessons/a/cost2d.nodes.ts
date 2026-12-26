import { solveCost2DKnapsack } from '../../../../algorithms/knapsack-cost2d/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  items: [{ a: 1, b: 2, v: 3 }, { a: 2, b: 1, v: 4 }],
  /** 頁首只看到 3×3，兩件剛好裝滿。 */
  top: { a: 3, b: 3 },
  a: 4,
  b: 4,
}

/** 處理完 0、1、2 件之後的三張表，取用時寫 [x][y]；求解器的列是 y，這裡轉過來。 */
export const layers = (a = DATA.top.a, b = DATA.top.b) => [0, 1, 2].map((n) => {
  const { table } = solveCost2DKnapsack(DATA.items.slice(0, n), a, b)
  return Array.from({ length: a + 1 }, (_, x) => table.map((row) => row[x]))
})

function top(): StageNode[] {
  const { a: wide, b: deep } = DATA.top
  const [zero, one, two] = layers()
  const at = (layer: number, x: number, y: number) => layer * (wide + 1) * (deep + 1) + x * (deep + 1) + y
  return [one, two].flatMap((table, layer) => table.flatMap((row, x) => row.map((value, y) => {
    const { a, b, v } = DATA.items[layer]
    const old = layer === 0 ? zero : one
    const fits = x >= a && y >= b
    const took = fits && old[x - a][y - b] + v === value && value > old[x][y]
    return node(`第 ${layer + 1} 件后 dp[${x}][${y}]`, value, took
      ? `取第 ${layer + 1} 件：两种费用同时扣掉 ${a} 和 ${b}。`
      : fits ? `取第 ${layer + 1} 件不会更好，保持原值。` : `费用不够，装不下第 ${layer + 1} 件。`, [
      `dp[${x}][${y}] = max(dp[${x}][${y}]${fits ? `, dp[${x - a}][${y - b}] + ${v}` : ''})`,
      `= max(${old[x][y]}${fits ? `, ${old[x - a][y - b]} + ${v}` : ''}) = ${value}`,
    ], layer === 0 ? [] : [
      from(at(0, x, y), `不取：${old[x][y]}`, !took),
      ...(fits ? [from(at(0, x - a, y - b), `取：${old[x - a][y - b]} + ${v} = ${old[x - a][y - b] + v}`, took)] : []),
    ])
  })))
}

function setup(): StageNode[] {
  return [
    ...DATA.items.map(({ a, b, v }, i) => tagged(node(`物品 ${i + 1}`, `v=${v}`, '左边一摞是费用 a，右边一摞是费用 b。装它就要同时付两种。', [`a = ${a}`, `b = ${b}`, `v = ${v}`]), `a=${a} b=${b} v=${v}`, 'up')),
    tagged(node('费用 A', `上限 ${DATA.a}`, '第一条容量线。', [`Σ a ≤ ${DATA.a}`]), `A=${DATA.a}`, 'up', 'accent'),
    tagged(node('费用 B', `上限 ${DATA.b}`, '第二条容量线，和 A 互不相通：一边有余也不能挪给另一边。', [`Σ b ≤ ${DATA.b}`]), `B=${DATA.b}`, 'up', 'source'),
  ]
}

function dimension(): StageNode[] {
  return [
    tagged(node('f[j]', '一条线', '一种费用，一个下标就说清还剩多少。', ['j = 0 … m']), 'f[j]', 'up'),
    tagged(node('dp[x][y]', '一个平面', '两种费用各剩多少互不决定，要用一对下标。', ['x = 0 … A', 'y = 0 … B'], [from(0, '每一行都是原来的一条线')]), 'dp[x][y]', 'up', 'accent'),
    tagged(node('x 轴', '费用 A', '往里走一格，A 多用 1。'), 'x', 'left'),
    tagged(node('y 轴', '费用 B', '往右走一格，B 多用 1。'), 'y', 'down'),
  ]
}

/** 決策圖用的一格：第二件、滿容量。 */
export function cell() {
  const x = DATA.a
  const y = DATA.b
  const item = DATA.items[1]
  const old = layers(x, y)[1]
  const stay = old[x][y]
  const source = old[x - item.a][y - item.b]
  return { x, y, ...item, stay, source, value: Math.max(stay, source + item.v) }
}

function decision(): StageNode[] {
  const { x, y, a, b, v, stay, source, value } = cell()
  return [
    tagged(node(`旧 dp[${x - a}][${y - b}]`, source, `A 退 ${a} 格，同时 B 退 ${b} 格。`, [`${x} − ${a} = ${x - a}`, `${y} − ${b} = ${y - b}`]), `dp[x−a][y−b] = ${source}`, 'up', 'chosen'),
    tagged(node(`旧 dp[${x}][${y}]`, stay, '不取这一件，两种费用都不动。'), `dp[x][y] = ${stay}`, 'down'),
    tagged(node('这一件', `+${v}`, '取它就加上它的价值。', [`a = ${a}`, `b = ${b}`, `v = ${v}`]), `+${v}`, 'up', 'chosen'),
    tagged(node(`新 dp[${x}][${y}]`, value, '两条路取较大的一条。', [
      `dp[${x}][${y}] = max(dp[${x}][${y}], dp[${x - a}][${y - b}] + ${v})`,
      `= max(${stay}, ${source} + ${v}) = ${value}`,
    ], [from(1, `不取：${stay}`, false), from(0, `取：${source} + ${v} = ${source + v}`)]), `max = ${value}`, 'up', 'accent'),
  ]
}

export const NODES = { top, setup, dimension, decision }
