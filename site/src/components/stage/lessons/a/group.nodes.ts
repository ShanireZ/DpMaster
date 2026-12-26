import { solveGroupKnapsack } from '../../../../algorithms/knapsack-group/index.ts'
import type { KnapsackGroup } from '../../../../algorithms/knapsack-group/index.ts'
import { add, from, node, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  top: { groups: [[{ w: 2, v: 3 }, { w: 3, v: 4 }], [{ w: 2, v: 2 }, { w: 4, v: 5 }], [{ w: 1, v: 1 }, { w: 2, v: 3 }]], capacity: 8 },
  groups: [[{ w: 2, v: 3 }, { w: 3, v: 4 }], [{ w: 2, v: 2 }, { w: 4, v: 5 }]],
  capacity: 6,
  /** 只有一組、容量 5：順序寫反就會把同組兩件都裝進去。 */
  order: { group: [{ w: 2, v: 3 }, { w: 3, v: 4 }], capacity: 5 },
}

/** 最優解裡每組選了哪一件；-1 是這組不選。由表格往回推。 */
export function picks(groups: readonly KnapsackGroup[], capacity: number): number[] {
  const { table } = solveGroupKnapsack(groups, capacity)
  let j = capacity
  return groups.map((_, back) => {
    const g = groups.length - back
    if (table[g][j] === table[g - 1][j]) return -1
    const k = groups[g - 1].findIndex(({ w, v }) => j >= w && table[g - 1][j - w] + v === table[g][j])
    j -= groups[g - 1][k].w
    return k
  }).toReversed()
}

function top(): StageNode[] {
  const { groups, capacity } = DATA.top
  const chosen = picks(groups, capacity)
  const offset = (g: number) => sum(groups.slice(0, g).map((items) => items.length))
  const kept = chosen.flatMap((k, g) => (k < 0 ? [] : [{ g, k, ...groups[g][k] }]))
  return [
    ...groups.flatMap((items, g) => items.map(({ w, v }, k) => node(`组 ${g + 1} 第 ${k + 1} 件`, `w=${w} v=${v}`, chosen[g] === k
      ? '这一组选了它，同组的其他件就都不能再选。'
      : '同组已经选了另一件，它只能留下。'))),
    node('背包', `价值 ${solveGroupKnapsack(groups, capacity).value}`, `三组各出一件，正好不超过容量 ${capacity}。`, [
      `重量 ${add(kept.map(({ w }) => w))} = ${sum(kept.map(({ w }) => w))}`,
      `${add(kept.map(({ v }) => v))} = ${sum(kept.map(({ v }) => v))}`,
    ], kept.map(({ g, k, v }) => from(offset(g) + k, `组 ${g + 1} 出第 ${k + 1} 件，价值 ${v}`))),
  ]
}

function setup(): StageNode[] {
  return DATA.groups.flatMap((items, g) => items.map(({ w, v }, k) => (
    tagged(node(`组 ${g + 1} 第 ${k + 1} 件`, `w=${w} v=${v}`, '同一个托盘里的两件互斥：至多拿走一件，也可以都不拿。'), `w=${w} v=${v}`, 'up')
  ))).concat(DATA.groups.map((_, g) => tagged(node(`组 ${g + 1}`, '至多一件', '一组只有一个铜圈，圈住哪件就是选了哪件。'), `组 ${g + 1}`, 'down', 'accent')))
}

/** 第二組在滿容量那一格：不選，或組內挑一件。 */
export function cell() {
  const { groups, capacity: j } = DATA
  const { table } = solveGroupKnapsack(groups, j)
  const old = table[1]
  const options = groups[1].map(({ w, v }) => ({ w, v, at: j - w, value: old[j - w] + v }))
  const best = table[2][j]
  return { j, old, options, best }
}

function transition(): StageNode[] {
  const { j, old, options, best } = cell()
  return [
    ...old.map((value, c) => {
      const used = options.find(({ at }) => at === c)
      return tagged(node(`f[1][${c}]`, value, used ? `腾出 ${used.w} 的容量，来源就落在这一格。` : c === j ? '不选第 2 组，容量不变。' : '只考虑第 1 组时的最优。'), String(value))
    }),
    tagged(node(`f[2][${j}]`, best, '不选本组，或者组内每件各试一次。来源都在上一行，所以本组至多选一件。', [
      `f[2][${j}] = max(f[1][${j}], ${options.map(({ at, v }) => `f[1][${at}] + ${v}`).join(', ')})`,
      `= max(${old[j]}, ${options.map(({ at, v }) => `${old[at]} + ${v}`).join(', ')}) = ${best}`,
    ], [
      from(j, `不选：${old[j]}`, old[j] === best),
      ...options.map(({ at, w, v, value }) => from(at, `选 (${w},${v})：${old[at]} + ${v} = ${value}`, value === best)),
    ]), `f[2][${j}] = ${best}`, 'down', 'accent'),
    ...options.map(({ at, w, v, value }) => tagged(node(`选 (${w},${v})`, `+${v}`, value === best ? '组内最好的一件。' : '也装得下，但不如另一件。', [`${old[at]} + ${v} = ${value}`], [from(at, `f[1][${at}] = ${old[at]}`)]), `+${v}`, 'up', value === best ? 'chosen' : 'source')),
  ]
}

/** 兩種循環次序各自算出的 f 陣列。 */
export function orders(): { right: number[]; wrong: number[] } {
  const { group, capacity } = DATA.order
  const right = Array.from({ length: capacity + 1 }, () => 0)
  const wrong = right.slice()
  for (let j = capacity; j >= 0; j--) for (const { w, v } of group) if (j >= w) right[j] = Math.max(right[j], right[j - w] + v)
  for (const { w, v } of group) for (let j = capacity; j >= w; j--) wrong[j] = Math.max(wrong[j], wrong[j - w] + v)
  return { right, wrong }
}

function order(): StageNode[] {
  const { group, capacity } = DATA.order
  const { right, wrong } = orders()
  const [a, b] = group
  return [
    ...right.map((value, j) => tagged(node(`正确 f[${j}]`, value, '组内两件都从处理本组之前的旧值出发，至多选中一件。'), String(value))),
    ...wrong.map((value, j) => tagged(node(`写反 f[${j}]`, value, j === capacity ? '第二件叠在已经装了第一件的结果上，同组两件都进了背包。' : '这一格的值与正确次序相同。', j === capacity ? [`${a.v} + ${b.v} = ${value}`] : []), String(value), 'on', value > right[j] ? 'invalid' : undefined)),
    tagged(node('先容量，后组内件', right[capacity], '同一个容量下，组内各件比一次，留下一件。', [`f[${capacity}] = ${right[capacity]}`]), '先 j，后组内件 ✓', 'up', 'chosen'),
    tagged(node('先组内件，后容量', wrong[capacity], '每件各跑一整轮，等于当成独立的 01 物品，组内互斥失效。', [`f[${capacity}] = ${wrong[capacity]}`]), '先组内件，后 j ✗', 'up', 'invalid'),
  ]
}

export const NODES = { top, setup, transition, order }
