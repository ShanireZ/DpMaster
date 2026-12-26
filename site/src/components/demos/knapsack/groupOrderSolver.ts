import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { recordGroupKnapsack } from '../../../algorithms/knapsack-group/internal.ts'
import { flatIndex } from './groupSolver.ts'
import type { Group } from './groupSolver.ts'

// 重複使用 groupSolver 的 Group / GItem 類型：Group = GItem[]，GItem = { w, v }
export type { Group } from './groupSolver'

function settled(row: (number | null)[]): Record<string, CellState> {
  const s: Record<string, CellState> = {}
  for (let c = 0; c < row.length; c++) if (row[c] !== null) s[key(0, c)] = 'settled'
  return s
}

const label = (g: number) => `组${g}`
const itemsStr = (items: readonly Group[number][], hit: number) =>
  items.map((it, k) => `${k === hit ? '★' : ''}(${it.w},${it.v})`).join(' ')

/**
 * 一維分組揹包 · 正確的循環順序：
 *   for 組 g:  for j = W..0(倒序):  for 組內每件 (w,v):  f[j]=max(f[j], f[j-w]+v)
 * 容量循環夾在「組」與「組內件」之間，處理某組時，組內不管試哪一件，f[j-w] 用的都是
 * 「本組尚未出手」的舊值，各件在同一起點上競爭，每組至多有一件勝出被計入。
 */
export function groupOrderCorrect(groups: Group[], W: number): VizModel {
  const run = recordGroupKnapsack(groups, W, 'rolling-correct')
  const f: (number | null)[] = Array<number | null>(W + 1).fill(0)
  const snap = (): (number | null)[][] => [f.slice()]
  // packs[j]：f[j] 這個值實際由哪些物品組成，供舞台上的背包使用。
  const packs: number[][] = Array.from({ length: W + 1 }, () => [])
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items: groups.flat(), capacity, taken, considering })
  const frames: Frame[] = []

  frames.push({
    values: snap(),
    states: settled(f),
    caption: '初始：容量 0…W 的最大价值都是 <b>0</b>（空背包）。',
    formula: 'f[j]=0',
    prop: prop([], null),
  })

  for (const event of run.events) {
      if (event.type !== 'rolling-cell') continue
      const {
        groupIndex: g, capacity: j, items, before: oldJ, best,
        takeIndex: hit, takeFrom,
      } = event
      f[j] = best
      const picked = hit < 0 ? null : flatIndex(groups, g - 1, hit)
      if (picked !== null) packs[j] = [...packs[takeFrom], picked]

      const states: Record<string, CellState> = settled(snap()[0])
      const arrows: Arrow[] = []
      if (hit >= 0) {
        states[key(0, takeFrom)] = 'source'
        arrows.push({ from: { r: 0, c: takeFrom }, to: { r: 0, c: j }, kind: 'chosen' })
        states[key(0, takeFrom)] = 'chosen'
      }
      states[key(0, j)] = 'current'

      let caption: string
      let formula: string
      if (hit >= 0) {
        const { w, v } = items[hit]
        const src = best - v // f[j-w] 的舊值（本組未動過）
        caption =
          `<b>${label(g)}</b> [${itemsStr(items, hit)}]，<b>逆推</b>到 j=${j}：组内最好的一件是 <b>(${w},${v})</b>，f[${j - w}]+${v} = <b>${best}</b>，大于原来的 f[${j}]=<b>${oldJ}</b>，更新为 <b>${best}</b>。<span class="ok"> f[${j - w}] 是处理本组之前的旧值，所以本组只计入这一件。</span>`
        formula = `f[${j}]=\\max(${oldJ},\\ ${src}+${v})=${best}`
      } else {
        caption = `<b>${label(g)}</b> [${itemsStr(items, -1)}]，<b>逆推</b>到 j=${j}：组内没有一件能让 f[${j}] 变大，保持 <b>${oldJ}</b>。`
        formula = `f[${j}]=${oldJ}`
      }
      frames.push({ values: snap(), states, active: { r: 0, c: j }, arrows, caption, formula, prop: prop(packs[j], picked, j) })
  }

  const fin = settled(f)
  fin[key(0, W)] = 'chosen'
  frames.push({
    values: snap(),
    states: fin,
    caption: `正确次序的答案 <b>f[${W}] = ${run.result.value}</b>：每组至多选一件。`,
    formula: `f[${W}]=${run.result.value}`,
    prop: prop(packs[W], null),
  })

  return {
    rows: 1,
    cols: W + 1,
    cell: 40,
    rowHeaderLabels: ['f'],
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}

/**
 * 一維分組揹包 · 錯誤的循環順序：
 *   for 組 g:  for 組內每件 (w,v):  for j = W..0:  f[j]=max(f[j], f[j-w]+v)
 * 容量循環沉到最裡層，組內每一件各自獨立跑一遍完整倒序揹包。前一件已改過 f[·]，後一件
 * 又在「前一件已裝進去」的結果上繼續疊，於是同組多件可同時選中，答案偏大。
 */
export function groupOrderWrong(groups: Group[], W: number): VizModel {
  const run = recordGroupKnapsack(groups, W, 'rolling-wrong')
  const f: (number | null)[] = Array<number | null>(W + 1).fill(0)
  const snap = (): (number | null)[][] => [f.slice()]
  // packs[j]：f[j] 這個值實際由哪些物品組成，供舞台上的背包使用。
  const packs: number[][] = Array.from({ length: W + 1 }, () => [])
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items: groups.flat(), capacity, taken, considering })
  const frames: Frame[] = []

  frames.push({
    values: snap(),
    states: settled(f),
    caption: '初始：容量 0…W 的最大价值都是 <b>0</b>（空背包）。',
    formula: 'f[j]=0',
    prop: prop([], null),
  })

  for (const event of run.events) {
        if (event.type !== 'wrong-cell') continue
        const {
          groupIndex: g, itemIndex: k, capacity: j, items,
          before: oldJ, candidate: cand, after, changed, stacked,
        } = event
        const { w, v } = items[k]
        f[j] = after
        const flat = flatIndex(groups, g - 1, k)
        if (changed) packs[j] = [...packs[j - w], flat]

        const states: Record<string, CellState> = settled(snap()[0])
        states[key(0, j - w)] = 'source'
        const arrows: Arrow[] = [
          { from: { r: 0, c: j - w }, to: { r: 0, c: j }, kind: changed ? 'chosen' : 'source' },
        ]
        if (changed) states[key(0, j - w)] = stacked ? 'invalid' : 'chosen'
        states[key(0, j)] = 'current'

        const step = `<b>${label(g)}</b> [${itemsStr(items, k)}]，第 <b>${k + 1}</b> 件 <b>(${w},${v})</b> 单独做一轮逆推，到 j=${j}。`
        const outcome = changed
          ? `取它得 f[${j - w}]+${v} = <b>${cand}</b>，大于原来的 f[${j}]=<b>${oldJ}</b>，更新为 <b>${cand}</b>。`
          : `取它得 f[${j - w}]+${v} = <b>${cand}</b>，不大于原来的 f[${j}]=<b>${oldJ}</b>，保持不变。`
        let caption = `${step} ${outcome}`
        if (stacked) {
          caption += ` <span class="bad">f[${j - w}] 已经含有本组前面的物品，这一步让<b>同一组选了多件</b>，违反了规则。</span>`
        }
        const formula = `f[${j}]=\\max(${oldJ},\\ ${cand - v}+${v})=${after}`

        frames.push({ values: snap(), states, active: { r: 0, c: j }, arrows, caption, formula, prop: prop(packs[j], flat, j) })
  }

  const fin = settled(f)
  fin[key(0, W)] = 'invalid'
  frames.push({
    values: snap(),
    states: fin,
    caption: run.result.value > recordGroupKnapsack(groups, W).result.value
      ? `错误次序的答案 <b>f[${W}] = ${run.result.value}</b>：同一组选了多件，比正确答案大。`
      : `错误次序的答案 <b>f[${W}] = ${run.result.value}</b>：这组数据碰巧与正确答案相同，但写法仍然是错的。`,
    formula: `f[${W}]=${run.result.value}`,
    prop: prop(packs[W], null),
  })

  return {
    rows: 1,
    cols: W + 1,
    cell: 40,
    rowHeaderLabels: ['f'],
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}
