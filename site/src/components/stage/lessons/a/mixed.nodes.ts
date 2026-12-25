import { solveMixedKnapsack } from '../../../../algorithms/knapsack-mixed/index.ts'
import type { MixedKnapsackItem } from '../../../../algorithms/knapsack-mixed/index.ts'
import { add, from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA: { items: MixedKnapsackItem[]; capacity: number; trace: number } = {
  items: [{ kind: '01', w: 2, v: 3 }, { kind: 'complete', w: 3, v: 4 }, { kind: 'multiple', w: 4, v: 5, m: 2 }],
  capacity: 9,
  /** 兩次快照畫到 f[8]。 */
  trace: 8,
}
const KIND = { '01': '×1', complete: '×∞', multiple: '×m' } as const
const RULE = { '01': '只有一件', complete: '要多少有多少', multiple: '限定件数' } as const

/** 容量 j 的最優取法：每件各拿幾份。 */
export function counts(j: number): number[] {
  const limit = ({ kind, w, m = 0 }: MixedKnapsackItem) => (kind === '01' ? 1 : kind === 'complete' ? Math.floor(j / w) : m)
  let best = { value: -1, taken: [0, 0, 0] }
  const [a, b, c] = DATA.items
  for (let x = 0; x <= limit(a); x++) for (let y = 0; y <= limit(b); y++) for (let z = 0; z <= limit(c); z++) {
    if (x * a.w + y * b.w + z * c.w > j) continue
    const value = x * a.v + y * b.v + z * c.v
    if (value > best.value) best = { value, taken: [x, y, z] }
  }
  return best.taken
}
export const best = () => solveMixedKnapsack(DATA.items, DATA.capacity).values

function top(): StageNode[] {
  const { items } = DATA
  return [
    ...items.map(({ kind, w, v }, i) => node(`物品 ${i + 1}`, KIND[kind], `${RULE[kind]}。`, [`w = ${w}`, `v = ${v}`])),
    ...best().map((value, j) => {
      const taken = counts(j)
      const used = taken.flatMap((n, i) => (n > 0 ? [{ n, i, ...items[i] }] : []))
      return node(`f[${j}]`, value, used.length === 0 ? '什么都放不下。' : `最优取法：${used.map(({ n, i }) => `物品 ${i + 1} 取 ${n} 件`).join('，')}。`, used.length === 0 ? [] : [
        `${add(used.map(({ n, v }) => n * v))} = ${value}`,
      ], used.map(({ n, i, v }) => from(i, `${n} 件，价值 ${n} × ${v} = ${n * v}`)))
    }),
  ]
}

function setup(): StageNode[] {
  return [
    ...DATA.items.map(({ kind, w, v }, i) => tagged(node(`物品 ${i + 1}`, KIND[kind], `${RULE[kind]}。`, [`w = ${w}`, `v = ${v}`]), `w=${w} v=${v} ${KIND[kind]}`, 'up')),
    tagged(node('背包', `容量 ${DATA.capacity}`, '三种件数规则不同，共用同一份容量，也共用同一条 f。', [`Σ w ≤ ${DATA.capacity}`]), `容量 m=${DATA.capacity}`, 'down', 'accent'),
  ]
}

function dispatch(): StageNode[] {
  return [
    tagged(node('只有一件', '倒序', '从大容量往小容量走，读到的 f[j−w] 还没装过这一件。', ['j = m … w']), '×1 倒序', 'left', 'chosen'),
    tagged(node('无限件', '正序', '从小容量往大容量走，读到的 f[j−w] 可能已经装过它，正好允许再装。', ['j = w … m']), '×∞ 正序', 'left', 'accent'),
    tagged(node('有限件', '拆包后倒序', '先按二进制捆成几包，每一包当成一件 01 物品，逐包倒序。', ['1, 2, 4, …, 余']), '×m 拆包后倒序', 'left', 'source'),
    tagged(node('同一格 f[j]', undefined, '方向不同，写的式子和写的数组都一样。', ['f[j] = max(f[j], f[j−w] + v)'], [from(0, '01 件倒序写入'), from(1, '完全件正序写入'), from(2, '每一包倒序写入')]), 'f[j]', 'right', 'accent'),
  ]
}

export function snapshots(): number[][] {
  const { items, trace } = DATA
  return [1, 2].map((n) => solveMixedKnapsack(items.slice(0, n), trace).values)
}

function trace(): StageNode[] {
  const [before, after] = snapshots()
  const [first, second] = DATA.items
  const n = before.length
  return [
    ...before.map((value, j) => tagged(node(`01 件之后 f[${j}]`, value, j < first.w ? '装不下物品 1。' : `物品 1 只能装一次，所以最多是 ${first.v}。`), String(value))),
    ...after.map((value, j) => {
      const again = j >= second.w ? after[j - second.w] + second.v : -1
      const raised = value > before[j]
      return tagged(node(`完全件之后 f[${j}]`, value, raised ? '同一行往左 3 格再加一件物品 2，比原来更好。' : '再加物品 2 也不会更好，保持原值。', j >= second.w ? [
        `f[${j}] = max(旧 f[${j}], f[${j - second.w}] + ${second.v})`,
        `= max(${before[j]}, ${after[j - second.w]} + ${second.v}) = ${value}`,
      ] : [`f[${j}] = ${value}`], [
        ...(j >= second.w ? [from(n + j - second.w, `本行 f[${j - second.w}] = ${after[j - second.w]}，再加 ${second.v}`, again === value)] : []),
        from(j, `原值 ${before[j]}`, before[j] === value),
      ]), String(value), 'on', raised ? 'accent' : undefined)
    }),
  ]
}

export const NODES = { top, setup, dispatch, trace }
