import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import {
  multiplePackCounts, recordMultipleKnapsack, splitMultipleItems,
} from '../../../algorithms/knapsack-multiple/internal.ts'
import type { MultiplePack } from '../../../algorithms/knapsack-multiple/internal.ts'
import type { MultipleKnapsackItem } from '../../../algorithms/knapsack-multiple/index.ts'

export type MultiItem = MultipleKnapsackItem

function settled(vals: (number | null)[][]): Record<string, CellState> {
  const s: Record<string, CellState> = {}
  for (let r = 0; r < vals.length; r++)
    for (let c = 0; c < vals[r].length; c++) if (vals[r][c] !== null) s[key(r, c)] = 'settled'
  return s
}

/** 一個「打包件」：由 cnt 件原物品捆成，等效重量 w=cnt·w0、價值 v=cnt·v0。 */
export type Pack = MultiplePack

/** 把件數上限 m 二進位拆分成若干打包件：1,2,4,…,以及餘數。 */
export function binarySplit(items: MultiItem[]): Pack[] {
  return splitMultipleItems(items)
}

/** 包的名稱：湊不滿下一個 2 的冪、剩下來的才叫餘數包；m=3、7 這類最後一包仍是 2 的冪。 */
const packName = (items: readonly MultiItem[], pack: Pack) =>
  Number.isInteger(Math.log2(items[pack.itemIdx].m + 1)) ? `×${pack.cnt}` : pack.label

/** 樸素打包數（Σmᵢ）與二進位打包數（Σ⌈log₂(mᵢ+1)⌉），供工具條對比。 */
export function packCounts(items: MultiItem[]): { naive: number; binary: number } {
  return multiplePackCounts(items)
}

/**
 * 多重揹包 · 二進位拆分 + 一維 01 倒序。
 * 把每種物品拆成若干打包件，每包當一件做 01 揹包（倒序，保證一包至多用一次）。
 * 網格為一維（1 行 W+1 列）。
 */
export function multipleKnapsack(items: MultiItem[], W: number): VizModel {
  const packs = binarySplit(items)
  const run = recordMultipleKnapsack(items, W)
  const f: (number | null)[] = Array<number | null>(W + 1).fill(0)
  const snap = (): (number | null)[][] => [f.slice()]
  // held[j]：f[j] 這個值實際由哪些物品組成，供舞台上的背包使用。
  const held: number[][] = Array.from({ length: W + 1 }, () => [])
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items: items, capacity, taken, considering })
  const frames: Frame[] = []

  const cnts = packCounts(items)
  frames.push({
    values: snap(),
    states: settled(snap()),
    caption:
      `初始：容量 0…${W} 下最大价值都是 <b>0</b>（空背包）。逐件摊开有 <b>${cnts.naive}</b> 件 01 物品，二进制拆分后只有 <b>${cnts.binary}</b> 个打包件。`,
    formula: 'f[j]=0',
    prop: prop([], null),
  })

  for (const event of run.events) {
      const { pack: pk, capacity: j, before: old, candidate: cand, after, better } = event
      f[j] = after
      if (better) held[j] = [...held[j - pk.w], ...Array<number>(pk.cnt).fill(pk.itemIdx)]

      const states: Record<string, CellState> = settled(snap())
      states[key(0, j - pk.w)] = 'source'
      const arrows: Arrow[] = [
        { from: { r: 0, c: j - pk.w }, to: { r: 0, c: j }, kind: better ? 'chosen' : 'source' },
      ]
      if (better) states[key(0, j - pk.w)] = 'chosen'
      states[key(0, j)] = 'current'

      const orig = items[pk.itemIdx]
      const outcome = better
        ? `取它得 f[${j - pk.w}]+${pk.v} = <b>${cand}</b>，大于原来的 f[${j}]=<b>${old}</b>，更新为 <b>${cand}</b>。`
        : `取它得 f[${j - pk.w}]+${pk.v} = <b>${cand}</b>，不大于原来的 f[${j}]=<b>${old}</b>，保持不变。`
      const caption =
        `物品 <b>${pk.itemIdx + 1}</b>（w=${orig.w}, v=${orig.v}）的 <b>${packName(items, pk)}</b> 包，含 ${pk.cnt} 件，重 ${pk.w}，价值 ${pk.v}。<b>逆推</b>到 j=${j}。 ${outcome}`
      const formula = `f[${j}]=\\max(f[${j}],\\ f[${j - pk.w}]+${pk.v})=${better ? cand : old}`
      frames.push({ values: snap(), states, active: { r: 0, c: j }, arrows, caption, formula, prop: prop(held[j], pk.itemIdx, j) })
  }

  const fin = settled(snap())
  fin[key(0, W)] = 'chosen'
  frames.push({
    values: snap(),
    states: fin,
    caption: `答案 <b>f[${W}] = ${run.result.value}</b>：${packs.length} 个打包件全部处理完，这是容量 ${W} 时的最大价值。每种物品取的件数都不超过它的上限。`,
    formula: `f[${W}]=${run.result.value}`,
    prop: prop(held[W], null),
  })

  return {
    rows: 1,
    cols: W + 1,
    rowHeaderLabels: ['f'],
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}
