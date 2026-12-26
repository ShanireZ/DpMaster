import { solveCountKnapsack } from '../../../../algorithms/knapsack-variant/index.ts'
import { add, from, node, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 5, v: 6 }], capacity: 5, victim: 2 }

const subsets = () => Array.from({ length: 1 << DATA.items.length }, (_, mask) => DATA.items.flatMap((_unused, i) => ((mask >> i) & 1 ? [i] : [])))
const weight = (picks: readonly number[]) => sum(picks.map((i) => DATA.items[i].w))
const worth = (picks: readonly number[]) => sum(picks.map((i) => DATA.items[i].v))
/** 恰好裝到 j 的所有取法。 */
export const exact = (j: number) => subsets().filter((picks) => weight(picks) === j)
const name = (picks: readonly number[]) => (picks.length === 0 ? '空集' : `{${picks.map((i) => DATA.items[i].w).join(', ')}}`)

export function lanes() {
  const cells = Array.from({ length: DATA.capacity + 1 }, (_, j) => j)
  const tops = cells.map((j) => subsets().filter((picks) => weight(picks) <= j).toSorted((a, b) => worth(b) - worth(a))[0])
  return {
    best: tops.map(worth),
    picks: tops,
    count: cells.map((j) => exact(j).length),
    can: cells.map((j) => (exact(j).length > 0 ? 1 : 0)),
  }
}

function top(): StageNode[] {
  const { best, picks, count, can } = lanes()
  const uses = (used: readonly number[]) => [...new Set(used)].map((i) => from(i, `重 ${DATA.items[i].w}，价值 ${DATA.items[i].v}`))
  return [
    ...DATA.items.map(({ w, v }, i) => node(`物品 ${i + 1}`, `w=${w} v=${v}`, '同一份输入，下面三行各问一个不同的问题。')),
    ...best.map((value, j) => node(`max f[${j}]`, value, `不超过 ${j} 时的最高价值：${name(picks[j])}。`, picks[j].length > 1 ? [`${add(picks[j].map((i) => DATA.items[i].v))} = ${value}`] : [], uses(picks[j]))),
    ...count.map((value, j) => node(`+ f[${j}]`, value, value === 0 ? `没有办法恰好装到 ${j}。` : `恰好装到 ${j} 的取法：${exact(j).map(name).join('、')}。`, value > 1 ? [`${add(exact(j).map(() => 1))} = ${value}`] : [], uses(exact(j).flat()))),
    ...can.map((value, j) => node(`|| f[${j}]`, value ? '可行' : '不可行', value ? `至少有一种取法恰好装到 ${j}。` : `一种都没有。`, [], uses(exact(j)[0] ?? []))),
  ]
}

function operators(): StageNode[] {
  return [
    tagged(node('共同的结构', undefined, '枚举物品、逐个容量，读 f[j] 和 f[j−w]，这部分三种问题完全相同。', ['f[j] = f[j] ⊕ f[j−w]']), 'f[j] ⊕ f[j−w]', 'down', 'accent'),
    tagged(node('max', '最优价值', '取的那一路再加上 v，两路留较大的。', ['f[j] = max(f[j], f[j−w] + v)'], [from(0, '枚举方式相同')]), 'max 最优价值', 'up'),
    tagged(node('+', '方案数', '取与不取是两类不同的方案，相加。', ['f[j] = f[j] + f[j−w]'], [from(0, '枚举方式相同')]), '+ 方案数', 'up'),
    tagged(node('||', '是否可行', '有一路走得通就行。', ['f[j] = f[j] || f[j−w]'], [from(0, '枚举方式相同')]), '|| 可不可行', 'up'),
  ]
}

function count(): StageNode[] {
  const counts = solveCountKnapsack(DATA.items, DATA.capacity).counts
  const n = counts.length
  const ways = exact(DATA.capacity)
  return [
    ...counts.map((value, j) => tagged(node(`f[${j}]`, value, value === 0 ? `没有办法恰好装到 ${j}。` : `恰好装到 ${j}：${exact(j).map(name).join('、')}。`, j === n - 1 ? [`${add(ways.map(() => 1))} = ${value}`] : [], j === n - 1 ? ways.map((_, k) => from(n + k, '贡献 1 种')) : []), String(value), 'on', j === n - 1 ? 'accent' : undefined)),
    ...ways.map((picks) => tagged(node(name(picks), '1 种', '一种取法给方案数加 1。', [`${add(picks.map((i) => DATA.items[i].w))} = ${DATA.capacity}`].filter(() => picks.length > 1)), `${name(picks)} +1`, 'up', 'chosen')),
  ]
}

export function undone() {
  const { items, capacity, victim } = DATA
  return {
    all: solveCountKnapsack(items, capacity).counts,
    less: solveCountKnapsack(items.filter((_, i) => i !== victim), capacity).counts,
    w: items[victim].w,
  }
}

function undo(): StageNode[] {
  const { all, less, w } = undone()
  const n = all.length
  return [
    ...all.map((value, j) => tagged(node(`全部物品 f[${j}]`, value, `三件都参与时，恰好装到 ${j} 的取法数。`), String(value))),
    ...less.map((value, j) => tagged(node(`缺第 3 件 g[${j}]`, value, j < w ? '第 3 件本来就装不下，不用减。' : '从小到大计算：g[j−w] 已经不含第 3 件，减掉它，就只剩不含这一件的取法。', j < w ? [`g[${j}] = ${value}`] : [
      `g[${j}] = f[${j}] − g[${j - w}]`,
      `${all[j]} − ${less[j - w]} = ${value}`,
    ], [from(j, `原来的 ${all[j]}`), ...(j < w ? [] : [from(n + j - w, `含第 3 件的有 g[${j - w}] = ${less[j - w]} 种`)])]), String(value), 'on', j < w ? undefined : 'accent')),
    tagged(node('第 3 件', `w=${w}`, '加入时逆推，去掉时正推，方向相反。'), `去掉 w=${w}`, 'up', 'invalid'),
  ]
}

export const NODES = { top, operators, count, undo }
