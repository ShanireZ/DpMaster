import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import type { BarTone, StageProp } from '../../stage/stageTypes.ts'
import { key } from '../../dp-engine/types.ts'
import { recordMerge248, recordTakeEnds } from '../../../algorithms/interval-merge/internal.ts'

function settled(table: (number | null)[][]): Record<string, CellState> {
  const states: Record<string, CellState> = {}
  for (let row = 0; row < table.length; row++) {
    for (let column = row; column < table.length; column++) {
      if (table[row][column] !== null) states[key(row, column)] = 'settled'
    }
  }
  return states
}

/** 一排數立成柱子；tone 說明每個數在這一步是什麼角色。 */
const bars = (values: number[], tone: (i: number) => BarTone | undefined, note?: (i: number) => string | undefined): StageProp =>
  ({ kind: 'bars', items: values.map((value, i) => ({ text: String(value), high: value, tone: tone(i), note: note?.(i) })) })

export function takeEnds(values: number[]): VizModel {
  const run = recordTakeEnds(values)
  const n = values.length
  const table = Array.from({ length: n }, () => Array<number | null>(n).fill(null))
  for (let index = 0; index < n; index++) table[index][index] = values[index]
  const snapshot = () => table.map((row) => row.slice())
  const frames: Frame[] = [{
    values: snapshot(),
    states: settled(table),
    prop: bars(values, () => undefined),
    caption: '<b>对角线</b>：只剩一个数时只能拿走它，净胜差 dp[l][l]=a[l]。',
    formula: 'dp[l][l]=a[l]',
  }]
  for (const event of run.events) {
    table[event.left][event.right] = event.value
    const source = event.pickedLeft
      ? { r: event.left + 1, c: event.right }
      : { r: event.left, c: event.right - 1 }
    const states = settled(table)
    states[key(source.r, source.c)] = 'chosen'
    states[key(event.left, event.right)] = 'current'
    const [from, to] = [event.left + 1, event.right + 1]
    const arrows: Arrow[] = [{ from: source, to: { r: event.left, c: event.right }, kind: 'chosen' }]
    frames.push({
      values: snapshot(),
      states,
      arrows,
      active: { r: event.left, c: event.right },
      prop: bars(values, (i) => (i < event.left || i > event.right ? 'ghost' : i === (event.pickedLeft ? event.left : event.right) ? 'chosen' : 'source')),
      caption: event.pickedLeft
        ? `区间 <b>[${from},${to}]</b>：取左端净胜 ${event.takeLeft}，取右端净胜 ${event.takeRight}。取左端，得 <b>${event.value}</b>。`
        : `区间 <b>[${from},${to}]</b>：取左端净胜 ${event.takeLeft}，取右端净胜 ${event.takeRight}。取右端，得 <b>${event.value}</b>。`,
      formula: `dp[${from}][${to}]=\\max(${event.takeLeft},\\ ${event.takeRight})=${event.value}`,
    })
  }
  const finalStates = settled(table)
  finalStates[key(0, n - 1)] = 'chosen'
  // 兩人都照表走，每個數最後歸誰。
  const first = new Set<number>()
  for (let [left, right, turn] = [0, n - 1, 0]; left <= right; turn++) {
    const picked = left === right || run.events.find((event) => event.left === left && event.right === right)!.pickedLeft ? left++ : right--
    if (turn % 2 === 0) first.add(picked)
  }
  frames.push({
    values: snapshot(),
    states: finalStates,
    prop: bars(values, (i) => (first.has(i) ? 'chosen' : 'source'), (i) => (first.has(i) ? '先手' : '后手')),
    caption: `先手的最大净胜差是 <b>${run.result.difference}</b>。所有数的总和是 ${run.result.total}，所以先手得 <b>${run.result.first}</b> 分。`,
    formula: `dp[1][${n}]=${run.result.difference}`,
  })
  return {
    rows: n,
    cols: n,
    cell: 40,
    rowHeaderLabels: Array.from({ length: n }, (_, index) => `l=${index + 1}`),
    colHeaderLabels: Array.from({ length: n }, (_, index) => `r=${index + 1}`),
    frames,
  }
}

export function merge248(values: number[]): VizModel {
  const run = recordMerge248(values)
  const n = values.length
  const table = Array.from({ length: n }, () => Array<number | null>(n).fill(null))
  for (let index = 0; index < n; index++) table[index][index] = values[index]
  const snapshot = () => table.map((row) => row.slice())
  const frames: Frame[] = [{
    values: snapshot(),
    states: settled(table),
    prop: bars(values, () => undefined),
    caption: '<b>对角线</b>：单个数本身就是一个数，dp[l][l]=a[l]。后面用 0 表示这段区间合不成一个数。',
    formula: 'dp[l][l]=a[l]',
  }]
  for (const event of run.events) {
    table[event.left][event.right] = event.value
    const states = settled(table)
    const arrows: Arrow[] = []
    if (event.split >= 0) {
      states[key(event.left, event.split)] = 'chosen'
      states[key(event.split + 1, event.right)] = 'chosen'
      arrows.push({ from: { r: event.left, c: event.split }, to: { r: event.left, c: event.right }, kind: 'chosen' })
      arrows.push({ from: { r: event.split + 1, c: event.right }, to: { r: event.left, c: event.right }, kind: 'chosen' })
    }
    states[key(event.left, event.right)] = 'current'
    const [from, to] = [event.left + 1, event.right + 1]
    const tried = event.attempts.map((attempt) => `k=${attempt.split + 1}: ${attempt.leftValue}|${attempt.rightValue}`).join(', ')
    frames.push({
      values: snapshot(),
      states,
      arrows,
      active: { r: event.left, c: event.right },
      prop: bars(values, (i) => (i < event.left || i > event.right ? 'ghost' : event.split >= 0 ? 'chosen' : 'bad'), (i) => (event.split < 0 || i < event.left || i > event.right ? undefined : i <= event.split ? '左' : '右')),
      caption: event.value > 0
        ? `区间 <b>[${from},${to}]</b> 在 k=${event.split + 1} 处分开，两侧都能合成 ${event.value - 1}，再并一次得 <b>${event.value}</b>。`
        : `区间 <b>[${from},${to}]</b> 合不成一个数，记 <b>0</b>。各个分割点两侧的值是 ${tried}，没有一对相等且大于 0。`,
      formula: event.value > 0 ? `dp[${from}][${to}]=${event.value - 1}+1=${event.value}` : `dp[${from}][${to}]=0`,
    })
  }
  const finalStates = settled(table)
  finalStates[key(run.result.bestStart, run.result.bestEnd)] = 'chosen'
  frames.push({
    values: snapshot(),
    states: finalStates,
    prop: bars(values, (i) => (i >= run.result.bestStart && i <= run.result.bestEnd ? 'chosen' : 'ghost')),
    caption: `所有区间里最大的值是 <b>${run.result.value}</b>，这就是能得到的最大的数。`,
    formula: `\\text{答案}=\\max_{l\\le r}dp[l][r]=${run.result.value}`,
  })
  return {
    rows: n,
    cols: n,
    cell: 40,
    rowHeaderLabels: Array.from({ length: n }, (_, index) => `l=${index + 1}`),
    colHeaderLabels: Array.from({ length: n }, (_, index) => `r=${index + 1}`),
    frames,
  }
}
