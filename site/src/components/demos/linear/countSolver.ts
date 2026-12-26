import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { StageProp, Track } from '../../stage/stageTypes.ts'
import { recordIntegerPartition, recordStairCount } from '../../../algorithms/linear-count/internal.ts'

function settled(values: (number | null)[][]): Record<string, CellState> {
  const states: Record<string, CellState> = {}
  for (let row = 0; row < values.length; row++) {
    for (let column = 0; column < values[row].length; column++) {
      if (values[row][column] !== null) states[key(row, column)] = 'settled'
    }
  }
  return states
}

export function stairCount(step: number): VizModel {
  const run = recordStairCount(step)
  const counts: (number | null)[] = Array<number | null>(step + 1).fill(null)
  counts[0] = 1
  if (step >= 1) counts[1] = 1
  const snap = (): (number | null)[][] => [counts.slice()]
  /** 石階：每級上面立著目前算出的走法數，兩條來路匯進 now。 */
  const flight = (now: number | null): StageProp => ({
    kind: 'bars',
    stairs: true,
    items: counts.map((count, i) => ({
      text: count === null ? '' : `${count}`, high: count ?? 0, note: `${i}`,
      ...(i === now ? { tone: 'current' as const } : now !== null && (i === now - 1 || i === now - 2) ? { tone: 'source' as const } : now === null && i === step && count !== null ? { tone: 'chosen' as const } : {}),
    })),
    links: now === null ? [] : [{ from: now - 1, to: now, tone: 'chosen' }, { from: now - 2, to: now, tone: 'chosen' }],
  })
  const frames: Frame[] = [{
    values: snap(),
    states: settled(snap()),
    prop: flight(null),
    caption: '<b>边界</b>：站着不动算一种走法，<b>f[0]=1</b>；到第 1 级只能跨一级，<b>f[1]=1</b>。',
    formula: step >= 1 ? 'f[0]=1,\\ f[1]=1' : 'f[0]=1',
  }]

  for (const event of run.events) {
    if (event.type === 'initialized') continue
    counts[event.step] = event.count
    const states = settled(snap())
    states[key(0, event.step - 1)] = 'source'
    states[key(0, event.step - 2)] = 'source'
    states[key(0, event.step)] = 'current'
    const arrows: Arrow[] = [
      { from: { r: 0, c: event.step - 1 }, to: { r: 0, c: event.step }, kind: 'chosen' },
      { from: { r: 0, c: event.step - 2 }, to: { r: 0, c: event.step }, kind: 'chosen' },
    ]
    frames.push({
      values: snap(),
      states,
      active: { r: 0, c: event.step },
      prop: flight(event.step),
      arrows,
      caption: `第 <b>${event.step}</b> 级：从第 ${event.step - 1} 级跨一级有 <b>${event.fromOne}</b> 种，从第 ${event.step - 2} 级跨两级有 <b>${event.fromTwo}</b> 种，共 <b>${event.count}</b> 种。`,
      formula: `f[${event.step}]=${event.fromOne}+${event.fromTwo}=${event.count}`,
    })
  }

  const finalStates = settled(snap())
  finalStates[key(0, step)] = 'chosen'
  frames.push({
    values: snap(),
    states: finalStates,
    caption: `答案 <b>f[${step}] = ${run.result.count}</b>。`,
    formula: `f[${step}]=${run.result.count}`,
    prop: flight(null),
  })
  return {
    rows: 1,
    cols: step + 1,
    rowHeaderLabels: ['f'],
    colHeaderLabels: Array.from({ length: step + 1 }, (_, index) => `${index}`),
    frames,
  }
}

/** 兩道長 i 的量槽：一道完全不用 j，一道先放一個 j，剩下的再拆。 */
function split(value: number, maximum: number, canUse: boolean, without: number, withMaximum: number): StageProp {
  const rows: Track[] = [{ key: 'without', length: value, label: `${without} 种`, pieces: [{ id: null, w: value, text: `每份≤${maximum - 1}`, tone: 'ghost' }] }]
  if (canUse) {
    rows.push({
      key: 'with', length: value, label: `${withMaximum} 种`,
      pieces: [
        { id: maximum, w: maximum, text: `${maximum}`, tone: 'current' },
        ...(value > maximum ? [{ id: null, w: value - maximum, text: `每份≤${maximum}`, tone: 'ghost' as const }] : []),
      ],
    })
  }
  return { kind: 'tracks', rows }
}

export function integerPartition(total: number): VizModel {
  const run = recordIntegerPartition(total)
  const size = total + 1
  const table: (number | null)[][] = Array.from({ length: size }, () => Array<number | null>(size).fill(null))
  for (let maximum = 0; maximum < size; maximum++) table[0][maximum] = 1
  for (let value = 1; value < size; value++) table[value][0] = 0
  const snap = (): (number | null)[][] => table.map((row) => row.slice())
  const frames: Frame[] = [{
    values: snap(),
    states: settled(table),
    caption: '<b>边界</b>：0 只有「一个数都不用」这一种拆法，所以第 0 行都是 1；没有数可用时拆不出正数，所以第 0 列其余是 0。',
    formula: 'dp[0][j]=1,\\ dp[i][0]=0\\ (i>0)',
  }]

  for (const event of run.events) {
    const { total: value, maximum } = event
    table[value][maximum] = event.count
    const states = settled(table)
    const arrows: Arrow[] = [
      { from: { r: value, c: maximum - 1 }, to: { r: value, c: maximum }, kind: 'chosen' },
    ]
    states[key(value, maximum - 1)] = 'source'
    if (event.canUseMaximum) {
      states[key(value - maximum, maximum)] = event.withMaximum > 0 ? 'chosen' : 'source'
      arrows.push({ from: { r: value - maximum, c: maximum }, to: { r: value, c: maximum }, kind: 'chosen' })
    }
    states[key(value, maximum)] = 'current'
    const caption = event.canUseMaximum
      ? `把 <b>${value}</b> 拆成不超过 <b>${maximum}</b> 的数：不用 ${maximum} 有 <b>${event.withoutMaximum}</b> 种，至少用一个 ${maximum} 有 <b>${event.withMaximum}</b> 种，共 <b>${event.count}</b> 种。`
      : `拆 <b>${value}</b> 时用不上 ${maximum}，与左边一格相同，是 <b>${event.count}</b> 种。`
    const formula = event.canUseMaximum
      ? `dp[${value}][${maximum}]=${event.withoutMaximum}+${event.withMaximum}=${event.count}`
      : `dp[${value}][${maximum}]=dp[${value}][${maximum - 1}]=${event.count}`
    frames.push({ values: snap(), states, active: { r: value, c: maximum }, arrows, caption, formula, prop: split(value, maximum, event.canUseMaximum, event.withoutMaximum, event.withMaximum) })
  }

  const finalStates = settled(table)
  finalStates[key(total, total)] = 'chosen'
  frames.push({
    values: snap(),
    states: finalStates,
    caption: `答案在右下角 <b>dp[${total}][${total}] = ${run.result.count}</b>。`,
    formula: `dp[${total}][${total}]=${run.result.count}`,
  })
  return {
    rows: size,
    cols: size,
    cell: 40,
    rowHeaderLabels: Array.from({ length: size }, (_, index) => `拆${index}`),
    colHeaderLabels: Array.from({ length: size }, (_, index) => `${index}`),
    rowHeaderTitle: '拆 i',
    colHeaderTitle: '≤ j',
    frames,
  }
}
