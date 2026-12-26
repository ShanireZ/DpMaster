import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { RingObjective } from '../../../algorithms/ring-interval/index.ts'
import { recordRingInterval } from '../../../algorithms/ring-interval/internal.ts'

export type Opt = RingObjective

function settled(table: (number | null)[][]): Record<string, CellState> {
  const states: Record<string, CellState> = {}
  for (let row = 0; row < table.length; row++) {
    for (let column = 0; column < table[row].length; column++) {
      if (table[row][column] !== null) states[key(row, column)] = 'settled'
    }
  }
  return states
}

export function ringMerge(values: number[], objective: Opt = 'min'): VizModel {
  const run = recordRingInterval(values, objective)
  const n = values.length
  const size = n * 2
  const table = Array.from({ length: size }, () => Array<number | null>(size).fill(null))
  for (let index = 0; index < size; index++) table[index][index] = 0
  const snapshot = () => table.map((row) => row.slice())
  const operator = objective === 'min' ? '\\min' : '\\max'
  const chain = [...values, ...values]
  const frames: Frame[] = [{
    values: snapshot(),
    states: settled(table),
    prop: { kind: 'piles', piles: chain, merge: null },
    caption: `<b>断环为链</b>：把 ${n} 堆复制一倍，接成长度 ${size} 的链。对角线 dp[l][l]=0。`,
    formula: 'a2[i]=a2[i+n]=a[i],\\quad dp[l][l]=0',
  }]
  for (const event of run.events) {
    table[event.left][event.right] = event.value
    const states = settled(table)
    states[key(event.left, event.split)] = 'chosen'
    states[key(event.split + 1, event.right)] = 'chosen'
    states[key(event.left, event.right)] = 'current'
    const arrows: Arrow[] = [
      { from: { r: event.left, c: event.split }, to: { r: event.left, c: event.right }, kind: 'chosen' },
      { from: { r: event.split + 1, c: event.right }, to: { r: event.left, c: event.right }, kind: 'chosen' },
    ]
    const [from, to, cut] = [event.left + 1, event.right + 1, event.split + 1]
    const picked = objective === 'min'
      ? `区间 <b>[${from},${to}]</b>：在 k=${cut} 处断开时，两半代价之和最小，是 ${event.splitValue}。加上区间和 ${event.sum}，得 <b>${event.value}</b>。`
      : `区间 <b>[${from},${to}]</b>：在 k=${cut} 处断开时，两半代价之和最大，是 ${event.splitValue}。加上区间和 ${event.sum}，得 <b>${event.value}</b>。`
    frames.push({
      values: snapshot(),
      states,
      arrows,
      active: { r: event.left, c: event.right },
      prop: { kind: 'piles', piles: chain, merge: { left: event.left, split: event.split, right: event.right } },
      caption: event.isWindow ? `${picked}<br>它恰好绕环一圈，是一个窗口。` : picked,
      formula: `dp[${from}][${to}]=${operator}_{k}(dp[${from}][k]+dp[k{+}1][${to}])+${event.sum}=${event.splitValue}+${event.sum}=${event.value}`,
    })
  }
  const finalStates = settled(table)
  for (let start = 0; start < n; start++) finalStates[key(start, start + n - 1)] = 'source'
  finalStates[key(run.result.start, run.result.start + n - 1)] = 'chosen'
  const best = run.events.find(({ left, right }) => left === run.result.start && right === left + n - 1)
  frames.push({
    values: snapshot(),
    states: finalStates,
    prop: { kind: 'piles', piles: chain, merge: best ? { left: best.left, split: best.split, right: best.right } : null },
    caption: objective === 'min'
      ? `比较 ${n} 个窗口，最小的从第 ${run.result.start + 1} 堆开始，<b>环形答案是 ${run.result.cost}</b>。`
      : `比较 ${n} 个窗口，最大的从第 ${run.result.start + 1} 堆开始，<b>环形答案是 ${run.result.cost}</b>。`,
    formula: `\\mathrm{ans}=${operator}_{1\\le i\\le ${n}}dp[i][i+${n}-1]=${run.result.cost}`,
  })
  return {
    rows: size,
    cols: size,
    cell: 38,
    rowHeaderLabels: Array.from({ length: size }, (_, index) => `l=${index + 1}`),
    colHeaderLabels: Array.from({ length: size }, (_, index) => `r=${index + 1}`),
    frames,
  }
}
