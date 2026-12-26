import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { recordZeroOneKnapsack } from '../../../algorithms/knapsack/internal.ts'
import type { KnapsackItem } from '../../../algorithms/knapsack/index.ts'

export type Item = KnapsackItem

function settled(vals: (number | null)[][]): Record<string, CellState> {
  const s: Record<string, CellState> = {}
  for (let r = 0; r < vals.length; r++)
    for (let c = 0; c < vals[r].length; c++) if (vals[r][c] !== null) s[key(r, c)] = 'settled'
  return s
}

/** 二維原型 01 揹包：f[i][j] = max(f[i-1][j], f[i-1][j-w]+v) */
export function knapsack2D(items: Item[], W: number): VizModel {
  const n = items.length
  const run = recordZeroOneKnapsack(items, W)
  const f: (number | null)[][] = Array.from({ length: n + 1 }, () => Array<number | null>(W + 1).fill(null))
  // packs[i][j]：f[i][j] 這個值實際由哪些物品組成，供舞台上的背包使用。
  const packs: number[][][] = Array.from({ length: n + 1 }, () => Array.from({ length: W + 1 }, () => []))
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items, capacity, taken, considering })
  for (let j = 0; j <= W; j++) f[0][j] = 0
  const snap = () => f.map((row) => row.slice())
  const frames: Frame[] = []

  frames.push({
    values: snap(),
    states: settled(f),
    caption: '<b>第 0 行</b>：一件物品都不考虑时，任何容量下最大价值都是 <b>0</b>。',
    formula: 'f[0][j] = 0',
    prop: prop([], null),
  })

  for (const event of run.events) {
    const { itemIndex: i, capacity: j, item, notTake, take, best, takeBetter } = event
    const { w, v } = item
    const canTake = take !== null
    f[i][j] = best
    packs[i][j] = takeBetter ? [...packs[i - 1][j - w], i - 1] : packs[i - 1][j]

    const states = settled(f)
    const arrows: Arrow[] = []
    states[key(i - 1, j)] = 'source'
    arrows.push({ from: { r: i - 1, c: j }, to: { r: i, c: j }, kind: takeBetter ? 'source' : 'chosen' })
    if (canTake) {
      states[key(i - 1, j - w)] = 'source'
      arrows.push({ from: { r: i - 1, c: j - w }, to: { r: i, c: j }, kind: takeBetter ? 'chosen' : 'source' })
    }
    if (takeBetter) states[key(i - 1, j - w)] = 'chosen'
    else states[key(i - 1, j)] = 'chosen'
    states[key(i, j)] = 'current'

    const caption = canTake
      ? `物品 <b>${i}</b>（w=${w}, v=${v}）· 容量 <b>${j}</b>：不取 = f[${i - 1}][${j}] = <b>${notTake}</b>；取 = f[${i - 1}][${j - w}]+${v} = <b>${take}</b> → 取较大者 <b>${best}</b>。`
      : `物品 <b>${i}</b>（w=${w}）· 容量 <b>${j}</b>：装不下（${j} &lt; ${w}），只能不取 = <b>${notTake}</b>。`
    const formula = canTake
      ? `f[${i}][${j}]=\\max(${notTake},\\ ${(take as number) - v}+${v})=${best}`
      : `f[${i}][${j}]=f[${i - 1}][${j}]=${notTake}`
    frames.push({ values: snap(), states, arrows, active: { r: i, c: j }, caption, formula, prop: prop(packs[i][j], i - 1, j) })
  }

  const fin = settled(f)
  fin[key(n, W)] = 'chosen'
  frames.push({
    values: snap(),
    states: fin,
    caption: `答案在右下角 <b>f[${n}][${W}] = ${run.result.value}</b>，考虑全部 ${n} 件、容量 ${W} 时的最大价值。`,
    formula: `f[${n}][${W}]=${run.result.value}`,
    prop: prop(packs[n][W], null),
  })

  return {
    rows: n + 1,
    cols: W + 1,
    rowHeaderLabels: Array.from({ length: n + 1 }, (_, i) => (i === 0 ? '∅' : `${i}`)),
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}

export type Mode1D = 'reverse' | 'forward' | 'complete'

/** 一維捲動陣列。reverse=01逆推(正確) · forward=01順推(製造重複取的 bug) · complete=完全揹包正推(正確) */
export function knapsack1D(items: Item[], W: number, mode: Mode1D): VizModel {
  const f: (number | null)[] = Array<number | null>(W + 1).fill(0)
  const packs: number[][] = Array.from({ length: W + 1 }, () => [])
  const prop = (taken: number[], considering: number | null, capacity = W): Frame['prop'] =>
    ({ kind: 'pack', items, capacity, taken, considering, wrong: mode === 'forward' })
  const snap = (): (number | null)[][] => [f.slice()]
  const frames: Frame[] = []
  const forward = mode !== 'reverse'

  frames.push({
    values: snap(),
    states: settled(snap()),
    caption: '初始：容量 0…W 的最大价值都是 <b>0</b>（空背包）。',
    formula: 'f[j]=0',
    prop: prop([], null),
  })

  for (let i = 1; i <= items.length; i++) {
    const { w, v } = items[i - 1]
    const updated = new Set<number>() // 本輪已被更新的下標（用於揭示順推 bug）
    const range: number[] = []
    if (forward) for (let j = w; j <= W; j++) range.push(j)
    else for (let j = W; j >= w; j--) range.push(j)

    for (const j of range) {
      const old = f[j] as number
      const from = f[j - w] as number
      const cand = from + v
      const better = cand > old
      const reused = forward && mode !== 'complete' && updated.has(j - w)
      if (better) {
        f[j] = cand
        packs[j] = [...packs[j - w], i - 1]
      }

      const states: Record<string, CellState> = settled(snap())
      states[key(0, j - w)] = 'source'
      const arrows: Arrow[] = [
        { from: { r: 0, c: j - w }, to: { r: 0, c: j }, kind: better ? 'chosen' : 'source' },
      ]
      if (better) states[key(0, j - w)] = reused ? 'invalid' : 'chosen'
      states[key(0, j)] = 'current'

      const step = forward
        ? `物品 <b>${i}</b>（w=${w}, v=${v}），<b>正推</b>到 j=${j}。`
        : `物品 <b>${i}</b>（w=${w}, v=${v}），<b>逆推</b>到 j=${j}。`
      const outcome = better
        ? `取它得 f[${j - w}]+${v} = <b>${cand}</b>，大于原来的 f[${j}]=<b>${old}</b>，更新为 <b>${cand}</b>。`
        : `取它得 f[${j - w}]+${v} = <b>${cand}</b>，不大于原来的 f[${j}]=<b>${old}</b>，保持不变。`
      let caption = `${step} ${outcome}`
      if (reused && better) {
        caption += ` <span class="bad">f[${j - w}] 本轮已被物品 ${i} 更新过，所以物品 ${i} 被<b>重复计入</b>。这就是 01 背包不能正推的原因。</span>`
      }
      if (better) updated.add(j)

      frames.push({ values: snap(), states, active: { r: 0, c: j }, arrows, caption, prop: prop(packs[j], i - 1, j) })
    }
  }

  const fin = settled(snap())
  fin[key(0, W)] = 'chosen'
  const note =
    mode === 'forward'
      ? `正推得到 <b>f[${W}] = ${f[W]}</b>。如果它比逆推的结果大，就是有物品被重复取了。`
      : mode === 'complete'
        ? `完全背包答案 <b>f[${W}] = ${f[W]}</b>：正推让同一种物品可以取多次。`
        : `逆推答案 <b>f[${W}] = ${f[W]}</b>：每件至多取一次。`
  frames.push({ values: snap(), states: fin, caption: note, formula: `f[${W}]=${f[W]}`, prop: prop(packs[W], null) })

  return {
    rows: 1,
    cols: W + 1,
    rowHeaderLabels: ['f'],
    colHeaderLabels: Array.from({ length: W + 1 }, (_, j) => `${j}`),
    frames,
  }
}
