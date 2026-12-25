import { solveDependencyKnapsack } from '../../../../algorithms/knapsack-dependency/index.ts'
import { add, from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  master: { w: 2, v: 3 },
  accessories: [{ w: 2, v: 4 }, { w: 3, v: 5 }],
  capacity: 7,
  /** 轉移圖裡，這一組之前已經處理過的一件。 */
  before: { w: 1, v: 2 },
}

const solved = () => solveDependencyKnapsack(DATA.master, DATA.accessories, DATA.capacity)
/** 依附件子集由小到大：只有主件、加附件一、加附件二、全帶。 */
export const combos = () => solved().combos.map(({ w, v, picks }) => ({ w, v, picks }))
export const best = () => combos().findIndex(({ v }) => v === solved().value)
const label = (picks: readonly boolean[]) => ['主件', ...picks.flatMap((on, i) => (on ? [`附件 ${i + 1}`] : []))].join(' + ')

function top(): StageNode[] {
  const { master, accessories, capacity } = DATA
  const winner = best()
  return [
    node('主件', `w=${master.w} v=${master.v}`, '两件附件都要靠它：不带主件，附件一件也不能带。'),
    ...accessories.map(({ w, v }, i) => node(`附件 ${i + 1}`, `w=${w} v=${v}`, '只有主件进了背包，它才有资格进。', [], [from(0, '依附于主件')])),
    ...combos().map(({ w, v, picks }, c) => {
      const parts = [master, ...accessories.filter((_, i) => picks[i])]
      return node(label(picks), `w=${w} v=${v}`, c === winner ? `容量 ${capacity} 刚好装下，价值最高。` : '四种搭配互斥，这一种没有被选中。', [
        ...(parts.length > 1 ? [`重量 ${add(parts.map((part) => part.w))} = ${w}`, `价值 ${add(parts.map((part) => part.v))} = ${v}`] : []),
      ], [from(0, '一定有主件'), ...picks.flatMap((on, i) => (on ? [from(i + 1, `带上附件 ${i + 1}`)] : []))])
    }),
  ]
}

function setup(): StageNode[] {
  const { master, accessories } = DATA
  return [
    tagged(node('主件', `w=${master.w} v=${master.v}`, '可以单独带走。'), `主件 (${master.w},${master.v})`, 'up', 'accent'),
    ...accessories.map(({ w, v }, i) => tagged(node(`附件 ${i + 1}`, `w=${w} v=${v}`, '锁链另一头是主件：不带主件就不能带它。', [], [from(0, '依附于主件')]), `附件 ${i + 1} (${w},${v})`, 'down')),
  ]
}

function reduce(): StageNode[] {
  const { master, accessories } = DATA
  const short = ['仅主', '主+附1', '主+附2', '主+附1+2']
  const all = combos()
  return [
    ...all.map(({ w, v, picks }, c) => {
      const parts = [master, ...accessories.filter((_, i) => picks[i])]
      return tagged(node(short[c], `w=${w} v=${v}`, '当成组里的一件普通物品。', parts.length > 1 ? [`重量 ${add(parts.map((part) => part.w))} = ${w}`, `价值 ${add(parts.map((part) => part.v))} = ${v}`] : []), `${short[c]} (${w},${v})`, c % 2 === 0 ? 'up' : 'down')
    }),
    tagged(node('同一组', '至多一种', '一个主件最后只会落实成一种搭配，所以四种归成一组，整组只有一个铜圈。', [], all.map((_, c) => from(c, short[c], c === best()))), '一组，至多选一', 'up', 'accent'),
  ]
}

/** 處理這一組之前的 f，以及滿容量那一格的每條路。 */
export function cell() {
  const { before, capacity: j } = DATA
  const old = Array.from({ length: j + 1 }, (_, c) => (c >= before.w ? before.v : 0))
  const options = combos().map(({ w, v }) => ({ w, v, at: j - w, value: old[j - w] + v }))
  return { j, old, options, best: Math.max(old[j], ...options.map(({ value }) => value)) }
}

function transition(): StageNode[] {
  const { j, old, options, best: value } = cell()
  return [
    ...old.map((was, c) => tagged(node(`旧 f[${c}]`, was, options.some(({ at }) => at === c) ? '有一种搭配从这一格出发。' : c === j ? '整组都不选，原样保留。' : '处理这一组之前的值。'), String(was))),
    tagged(node(`新 f[${j}]`, value, '不选本组，或者四种搭配各试一次，全部从旧值出发。', [
      `f[${j}] = max(f[${j}], ${options.map(({ at, v }) => `f[${at}] + ${v}`).join(', ')})`,
      `= max(${old[j]}, ${options.map(({ at, v }) => `${old[at]} + ${v}`).join(', ')}) = ${value}`,
    ], [
      from(j, `不选本组：${old[j]}`, old[j] === value),
      ...options.map((option) => from(option.at, `搭配 (${option.w},${option.v})：${old[option.at]} + ${option.v} = ${option.value}`, option.value === value)),
    ]), `f[${j}] = ${value}`, 'right', 'accent'),
  ]
}

export const NODES = { top, setup, reduce, transition }
