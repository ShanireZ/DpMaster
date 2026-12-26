import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { countMixedUnits, recordMixedKnapsack } from '../../../algorithms/knapsack-mixed/internal.ts'
import type { MixedKnapsackItem, MixedKnapsackKind } from '../../../algorithms/knapsack-mixed/index.ts'

/** 物品的「件數屬性」：01 = 恰一件、complete = 無限件、multiple = 有限 m 件。 */
export type MixKind = MixedKnapsackKind
export type MixItem = MixedKnapsackItem

function settled(vals: (number | null)[][]): Record<string, CellState> {
  const s: Record<string, CellState> = {}
  for (let r = 0; r < vals.length; r++)
    for (let c = 0; c < vals[r].length; c++) if (vals[r][c] !== null) s[key(r, c)] = 'settled'
  return s
}

const KIND_CN: Record<MixKind, string> = { '01': '01（至多一件）', complete: '完全（无限件）', multiple: '多重（有限件）' }

/**
 * 混合揹包 · 同一維 f[j] 上按件數屬性分派。
 * 01 → 倒序一遍；complete → 正序一遍；multiple → 二進位拆包後每包倒序。
 * 三者共用同一套 f[j]=max(f[j], f[j-w]+v)，只有循環方向 / 是否拆包不同。
 * 網格為一維（1 行 W+1 列）。
 */
export function mixedKnapsack(items: MixItem[], W: number): VizModel {
  const run = recordMixedKnapsack(items, W)
  const units = countMixedUnits(items)
  const f: (number | null)[] = Array<number | null>(W + 1).fill(0)
  const snap = (): (number | null)[][] => [f.slice()]
  // packs[j]：f[j] 這個值實際由哪些物品組成，供舞台上的背包使用。
  const packs: number[][] = Array.from({ length: W + 1 }, () => [])
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items: items, capacity, taken, considering })
  const frames: Frame[] = []

  const summary = items
    .map((it, i) => `物品 ${i + 1}：<b>${KIND_CN[it.kind]}</b>`)
    .join('；')
  frames.push({
    values: snap(),
    states: settled(snap()),
    caption: `初始：容量 0…${W} 下最大价值都是 <b>0</b>（空背包）。件数规则：${summary}。它们更新的是<b>同一个 f[j]</b>，只是转移方式不同。`,
    formula: 'f[j]=0',
    prop: prop([], null),
  })

  for (const event of run.events) {
      const { unit: un, capacity: j, before: old, candidate: cand, after, better } = event
      f[j] = after
      if (better) packs[j] = [...packs[j - un.w], ...Array<number>(un.count ?? 1).fill(un.itemIndex)]

      const states: Record<string, CellState> = settled(snap())
      states[key(0, j - un.w)] = 'source'
      const arrows: Arrow[] = [
        { from: { r: 0, c: j - un.w }, to: { r: 0, c: j }, kind: better ? 'chosen' : 'source' },
      ]
      if (better) states[key(0, j - un.w)] = 'chosen'
      states[key(0, j)] = 'current'

      const src = items[un.itemIndex]
      const count = un.count ?? 1
      // 只有湊不滿 2 的冪的最後一包才叫餘數包；m=3、7 時最後一包仍是 2 的冪。
      const packName = Number.isInteger(Math.log2((src.m ?? 1) + 1)) ? `×${count} 包` : un.tag
      const step = un.kind === 'multiple'
        ? `物品 <b>${un.itemIndex + 1}</b> 是多重件，处理它的 <b>${packName}</b>，含 ${count} 件，重 ${un.w}，价值 ${un.v}。<b>逆推</b>到 j=${j}。`
        : un.kind === '01'
          ? `物品 <b>${un.itemIndex + 1}</b>（w=${src.w}, v=${src.v}）是 01 件，<b>逆推</b>到 j=${j}。`
          : `物品 <b>${un.itemIndex + 1}</b>（w=${src.w}, v=${src.v}）是完全件，<b>正推</b>到 j=${j}。`
      const outcome = better
        ? `取它得 f[${j - un.w}]+${un.v} = <b>${cand}</b>，大于原来的 f[${j}]=<b>${old}</b>，更新为 <b>${cand}</b>。`
        : `取它得 f[${j - un.w}]+${un.v} = <b>${cand}</b>，不大于原来的 f[${j}]=<b>${old}</b>，保持不变。`
      const caption = `${step} ${outcome}`
      // ★ formula 只含數學，禁中文（KaTeX 無 CJK 字形）。
      const formula = `f[${j}]=\\max(f[${j}],\\ f[${j - un.w}]+${un.v})=${better ? cand : old}`
      frames.push({ values: snap(), states, active: { r: 0, c: j }, arrows, caption, formula, prop: prop(packs[j], un.itemIndex, j) })
  }

  const fin = settled(snap())
  fin[key(0, W)] = 'chosen'
  frames.push({
    values: snap(),
    states: fin,
    caption: `答案 <b>f[${W}] = ${run.result.value}</b>：一共做了 ${units} 轮，这是容量 ${W} 时的最大价值。01 件至多取一次，完全件可以反复取，多重件不超过上限。`,
    formula: `f[${W}]=${run.result.value}`,
    prop: prop(packs[W], null),
  })

  return {
    rows: 1,
    cols: W + 1,
    rowHeaderLabels: ['f'],
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}

/** 供工具條展示：本組混合物品展開成多少個轉移單元。 */
export function unitCount(items: MixItem[]): number {
  return countMixedUnits(items)
}
