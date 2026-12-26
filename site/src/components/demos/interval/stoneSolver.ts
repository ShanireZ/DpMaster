import type { VizModel, Frame, CellState, Arrow } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { recordStoneMerge } from '../../../algorithms/stone-merge/internal.ts'
import type { StoneMergeObjective } from '../../../algorithms/stone-merge/index.ts'

export type Opt = StoneMergeObjective

function settled(values: (number | null)[][]): Record<string, CellState> {
  const states: Record<string, CellState> = {}
  for (let row = 0; row < values.length; row++) {
    for (let column = 0; column < values[row].length; column++) {
      if (values[row][column] !== null) states[key(row, column)] = 'settled'
    }
  }
  return states
}
/** 區間合併結果的教學 Adapter：重放領域事件，生成三角表軌跡。 */
export function stoneMerge(a: number[], opt: Opt = 'min'): VizModel {
  const n = a.length
  const run = recordStoneMerge(a, opt)
  const dp: (number | null)[][] = Array.from({ length: n }, () => Array<number | null>(n).fill(null))
  for (let index = 0; index < n; index++) dp[index][index] = 0
  const snap = () => dp.map((row) => row.slice())
  const frames: Frame[] = [
    {
      values: snap(),
      states: settled(dp),
      caption:
        '<b>对角线（区间长度 1）</b>：单独一堆石子不用合并，代价为 <b>0</b>。下三角（l&gt;r）不是合法区间，留作空白。',
      formula: 'dp[l][l] = 0',
      prop: { kind: 'piles', piles: a, merge: null },
    },
  ]
  const optFn = opt === 'min' ? '\\min' : '\\max'

  for (const event of run.events) {
    const { left: l, right: r, bestSplit, cost, sum, bestBase, length, candidates } = event
    dp[l][r] = cost
    const states = settled(dp)
    const arrows: Arrow[] = []
    states[key(l, bestSplit)] = 'chosen'
    states[key(bestSplit + 1, r)] = 'chosen'
    arrows.push({ from: { r: l, c: bestSplit }, to: { r: l, c: r }, kind: 'chosen' })
    arrows.push({ from: { r: bestSplit + 1, c: r }, to: { r: l, c: r }, kind: 'chosen' })
    states[key(l, r)] = 'current'

    const splitText = candidates.map((candidate, index) => `${l + index === bestSplit ? '★' : ''}${candidate}`)
    const [from, to, cut, tried] = [l + 1, r + 1, bestSplit + 1, splitText.join(', ')]
    const caption = opt === 'min'
      ? `区间 <b>[${from},${to}]</b>，长度 ${length}，区间和 ${sum}。从左到右枚举分割点 k，两半代价之和依次是 {${tried}}，最小是 <b>${bestBase}</b>，在 k=${cut} 处断开。再加区间和，dp[${from}][${to}] = <b>${cost}</b>。`
      : `区间 <b>[${from},${to}]</b>，长度 ${length}，区间和 ${sum}。从左到右枚举分割点 k，两半代价之和依次是 {${tried}}，最大是 <b>${bestBase}</b>，在 k=${cut} 处断开。再加区间和，dp[${from}][${to}] = <b>${cost}</b>。`
    const formula =
      `dp[${from}][${to}]=${optFn}_{k}(dp[${from}][k]+dp[k{+}1][${to}])+${sum}` +
      `=${bestBase}+${sum}=${cost}`
    frames.push({
      values: snap(),
      states,
      arrows,
      active: { r: l, c: r },
      caption,
      formula,
      prop: { kind: 'piles', piles: a, merge: { left: l, split: bestSplit, right: r } },
    })
  }

  const finalStates = settled(dp)
  const whole = run.events.at(-1)
  const total = run.result.cost
  let ending = '没有石子，不用合并，总代价为 <b>0</b>。'
  if (n > 0) {
    ending = opt === 'min'
      ? `答案在<b>右上角 dp[1][${n}] = ${total}</b>，这是把全部 ${n} 堆石子并成一堆的最小总代价。`
      : `答案在<b>右上角 dp[1][${n}] = ${total}</b>，这是把全部 ${n} 堆石子并成一堆的最大总代价。`
  }
  if (n > 0) finalStates[key(0, n - 1)] = 'chosen'
  frames.push({
    values: snap(),
    states: finalStates,
    caption: ending,
    formula: n === 0 ? '0' : `dp[1][${n}]=${total}`,
    prop: {
      kind: 'piles',
      piles: a,
      merge: whole ? { left: whole.left, split: whole.bestSplit, right: whole.right } : null,
    },
  })

  return {
    rows: n,
    cols: n,
    cell: 40,
    rowHeaderLabels: Array.from({ length: n }, (_, left) => `l=${left + 1}`),
    colHeaderLabels: Array.from({ length: n }, (_, right) => `r=${right + 1}`),
    frames,
  }
}
