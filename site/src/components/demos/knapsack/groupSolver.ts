import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { recordGroupKnapsack } from '../../../algorithms/knapsack-group/internal.ts'
import type { GroupItem } from '../../../algorithms/knapsack-group/index.ts'

export type GItem = GroupItem
export type Group = GItem[]

/** 第 g 組（0-based）第 k 件在「全部組攤平」之後的編號；參數台與舞台都用它。 */
export const flatIndex = (groups: readonly Group[], g: number, k: number): number =>
  groups.slice(0, g).reduce((sum, group) => sum + group.length, k)

function settled(vals: (number | null)[][]): Record<string, CellState> {
  const s: Record<string, CellState> = {}
  for (let r = 0; r < vals.length; r++)
    for (let c = 0; c < vals[r].length; c++) if (vals[r][c] !== null) s[key(r, c)] = 'settled'
  return s
}

/**
 * 二維原型分組揹包：f[g][j] = max( f[g-1][j]（本組一件都不選）,
 *   max_{組內第 k 件}( f[g-1][j-w_k] + v_k )（本組只選這一件） )
 * 關鍵：轉移一律只從上一行 f[g-1][·] 取值，絕不從本行已更新的值來，
 * 這樣每組至多貢獻一件。第 g 行 = 前 g 組的最優。
 */
export function group2D(groups: Group[], W: number): VizModel {
  const G = groups.length
  const run = recordGroupKnapsack(groups, W)
  const f: (number | null)[][] = Array.from({ length: G + 1 }, () => Array<number | null>(W + 1).fill(null))
  for (let j = 0; j <= W; j++) f[0][j] = 0
  const snap = () => f.map((row) => row.slice())
  // packs[g][j]：f[g][j] 這個值實際由哪些件組成，供舞台上的背包使用。
  const packs: number[][][] = Array.from({ length: G + 1 }, () => Array.from({ length: W + 1 }, () => []))
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items: groups.flat(), capacity, taken, considering })
  const frames: Frame[] = []

  frames.push({
    values: snap(),
    states: settled(f),
    caption: '<b>第 0 行</b>：一组都不考虑时，任何容量下最大价值都是 <b>0</b>（初始化的地基）。',
    formula: 'f[0][j] = 0',
    prop: prop([], null),
  })

  for (const event of run.events) {
      if (event.type !== 'table-cell') continue
      const { groupIndex: g, capacity: j, items, skip, bestTake, takeIndex: takeIdx, best, takeWins } = event
      f[g][j] = best
      const hit = takeIdx < 0 ? null : flatIndex(groups, g - 1, takeIdx)
      packs[g][j] = takeWins ? [...packs[g - 1][j - items[takeIdx].w], hit!] : packs[g - 1][j]

      const states = settled(f)
      const arrows: Arrow[] = []
      // 「跳過本組」的來源：上一行同列
      states[key(g - 1, j)] = 'source'
      arrows.push({ from: { r: g - 1, c: j }, to: { r: g, c: j }, kind: takeWins ? 'source' : 'chosen' })
      // 「選本組某件」的來源：上一行 j-w 列
      if (takeIdx >= 0) {
        const w = items[takeIdx].w
        states[key(g - 1, j - w)] = 'source'
        arrows.push({ from: { r: g - 1, c: j - w }, to: { r: g, c: j }, kind: takeWins ? 'chosen' : 'source' })
      }
      if (takeWins) states[key(g - 1, j - items[takeIdx].w)] = 'chosen'
      else states[key(g - 1, j)] = 'chosen'
      states[key(g, j)] = 'current'

      const items_str = items.map((it, k) => `${k === takeIdx ? '★' : ''}(${it.w},${it.v})`).join(' ')
      let caption: string
      let formula: string
      if (takeIdx >= 0) {
        const { w, v } = items[takeIdx]
        caption =
          `组 <b>${g}</b> [${items_str}] · 容量 <b>${j}</b>：不选本组 = f[${g - 1}][${j}] = <b>${skip}</b>；` +
          `选组内 <b>(${w},${v})</b> = f[${g - 1}][${j - w}]+${v} = <b>${bestTake}</b> → 取较大者 <b>${best}</b>。`
        formula = `f[${g}][${j}]=\\max(${skip},\\ ${f[g - 1][j - w]}+${v})=${best}`
      } else {
        caption = `组 <b>${g}</b> [${items_str}] · 容量 <b>${j}</b>：组内没有件装得下（j 太小），只能不选本组 = <b>${skip}</b>。`
        formula = `f[${g}][${j}]=f[${g - 1}][${j}]=${skip}`
      }
      frames.push({ values: snap(), states, arrows, active: { r: g, c: j }, caption, formula, prop: prop(packs[g][j], hit, j) })
  }

  const fin = settled(f)
  fin[key(G, W)] = 'chosen'
  frames.push({
    values: snap(),
    states: fin,
    caption: `答案在右下角 <b>f[${G}][${W}] = ${run.result.value}</b>，考虑全部 ${G} 组、容量 ${W}、每组至多取一件时的最大价值。`,
    formula: `f[${G}][${W}]=${run.result.value}`,
    prop: prop(packs[G][W], null),
  })

  return {
    rows: G + 1,
    cols: W + 1,
    cell: 40,
    rowHeaderLabels: Array.from({ length: G + 1 }, (_, g) => (g === 0 ? '∅' : `组${g}`)),
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}
