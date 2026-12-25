import { solveZeroOneKnapsack } from '../../../../algorithms/knapsack/index.ts'
import { add, from, node, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }],
  capacity: 8,
  /** 交換論證：六格容量條，高的每格值 2、低的每格值 1。 */
  swap: { cells: 6, high: 4, rich: 2, poor: 1 },
}

/** 依單位價值由高到低裝，最後一件切開。 */
export function greedy() {
  let left = DATA.capacity
  const fills = DATA.items
    .map((item, id) => ({ id, ...item }))
    .toSorted((a, b) => b.v / b.w - a.v / a.w)
    .map((item) => {
      const units = Math.min(left, item.w)
      left -= units
      return { ...item, units, value: (item.v / item.w) * units }
    })
  return { fills, total: sum(fills.map(({ value }) => value)), whole: solveZeroOneKnapsack(DATA.items, DATA.capacity).value }
}
export const density = (id: number) => DATA.items[id].v / DATA.items[id].w
const tidy = (value: number) => String(Math.round(value * 100) / 100)

function fillNodes(): StageNode[] {
  return greedy().fills.map(({ id, w, v, units, value }) => node(`物品 ${id + 1}`, `取 ${units}/${w}`, units === w
    ? '单位价值更高，整件装进去。'
    : `容量只剩 ${units} 格，切下 ${units}/${w} 填满。`, [
    `v/w = ${tidy(v / w)}`,
    ...(units === w ? [] : [`${tidy(units / w)} × ${v} = ${tidy(value)}`]),
  ]))
}

function top(): StageNode[] {
  const { fills, total, whole } = greedy()
  return [
    ...fillNodes(),
    node('总价值', tidy(total), `容量一格不剩。只能整取时最多 ${whole}。`, [`${add(fills.map(({ value }) => Number(tidy(value))))} = ${tidy(total)}`],
      fills.map(({ value }, i) => from(i, `贡献 ${tidy(value)}`))),
  ]
}

function divisible(): StageNode[] {
  return [
    tagged(node('整件物品', '0 或 1', '箱子拆不开，要么整箱装，要么留下。', ['x = 0 或 1']), '整件：0 或 1', 'up'),
    tagged(node('一袋金粉', '0 到 1', '想舀多少舀多少，总能把缝隙填满。', ['0 ≤ x ≤ 1']), '金粉：0 到 1', 'up', 'accent'),
    tagged(node('舀出一半', '0.5 袋', '取走多少，就按比例算多少价值。', ['x = 0.5'], [from(1, '从整袋里舀出来')]), '0.5 袋', 'up', 'chosen'),
  ]
}

export function swap() {
  const { cells, high, rich, poor } = DATA.swap
  return { cells, high, rich, poor, before: high * rich + poor, after: (high + 1) * rich }
}

function exchange(): StageNode[] {
  const { high, rich, poor, before, after } = swap()
  return [
    tagged(node('换之前', before, '高性价比的还没拿完，却给了低性价比的一格。', [`${high} × ${rich} + ${poor} = ${before}`]), `价值 ${before}`, 'left'),
    tagged(node('换之后', after, '只动这一格，占用的容量没变。', [`${high + 1} × ${rich} = ${after}`], [from(0, `多了 ${after - before}`)]), `价值 ${after}`, 'left', 'chosen'),
    tagged(node('低的一格', `v/w=${poor}`, '它占的这一格，本来可以更值钱。'), `v/w=${poor}`, 'up', 'invalid'),
    tagged(node('高的一格', `v/w=${rich}`, '同样一格容量，价值更高。', [`${rich} − ${poor} = ${rich - poor}`], [from(2, '换掉它', false)]), `v/w=${rich}`, 'up', 'chosen'),
  ]
}

function filled(): StageNode[] {
  const { fills, total, whole } = greedy()
  const base = fillNodes()
  return [
    ...fills.map(({ v, w, units }, i) => tagged(base[i], units === w ? `${v}/${w}` : `${v}/${w} 切 ${units}/${w}`, 'up', units === w ? undefined : 'source')),
    tagged(node('容量 8', tidy(total), `正好填满。只能整取时最多 ${whole}，中间会留下缝隙。`, [`${add(fills.map(({ value }) => Number(tidy(value))))} = ${tidy(total)}`], fills.map(({ value }, i) => from(i, `贡献 ${tidy(value)}`))), `总价值 ${tidy(total)}`, 'down', 'accent'),
    tagged(node('切剩的一块', '1/4', '背包已经满了，这一块留在外面。', [], [from(2, '从物品 3 切下')]), '剩 1/4', 'up'),
  ]
}

export const NODES = { top, divisible, exchange, greedy: filled }
