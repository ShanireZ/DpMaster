import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { Track } from '../../stage/stageTypes.ts'
import type { BitmaskCoverChoice } from '../../../algorithms/bitmask-cover/index.ts'
import { recordBitmaskCover } from '../../../algorithms/bitmask-cover/internal.ts'

export type Choice = BitmaskCoverChoice

export interface CoverResult {
  ans: number
  full: number
  /** 湊出全集的一組選擇；湊不出來是空的。 */
  picks: number[]
}

export function solveCover(universe: number, choices: Choice[]): CoverResult {
  const run = recordBitmaskCover(universe, choices)
  const picks = new Map<number, number[]>([[0, []]])
  for (const event of run.events) if (event.updated) picks.set(event.next, [...picks.get(event.covered)!, event.choice])
  return { ans: run.result.cost, full: run.result.full, picks: picks.get(run.result.full) ?? [] }
}

const letter = (index: number) => String.fromCharCode(65 + index)
const binary = (mask: number, width: number) => mask.toString(2).padStart(width, '0')

/** 一排元素：蓋到的亮著，高位在左。 */
function shelf(label: string, mask: number, width: number, tone: 'current' | 'chosen' | 'plain'): Track {
  return {
    key: label,
    label,
    length: width,
    pieces: toBits(mask, width).reverse().map((bit, i) => ({ id: null, w: 1, text: String(width - 1 - i), tone: bit ? tone : 'ghost' })),
  }
}

/** dp[S] 排成方格：高兩位選列，低兩位選行。 */
export function coverTable(choices: Choice[]): VizModel {
  const width = 4
  const run = recordBitmaskCover(width, choices)
  const place = (mask: number) => ({ r: mask >> 2, c: mask & 3 })
  const grid = (table: readonly number[]) => Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_unused, c) => (table[r * 4 + c] < 0 ? null : table[r * 4 + c])))
  const settled = (table: readonly number[]): Record<string, CellState> =>
    Object.fromEntries(table.flatMap((value, mask) => (value < 0 ? [] : [[key(place(mask).r, place(mask).c), 'settled' as CellState]])))
  const start = Array.from({ length: 16 }, (_, mask) => (mask === 0 ? 0 : -1))
  const { full, cost } = run.result
  const frames: Frame[] = [{
    values: grid(start),
    states: { [key(0, 0)]: 'chosen' },
    prop: { kind: 'tracks', rows: [shelf('已盖 S', 0, width, 'plain')] },
    caption: '<b>起点</b>：dp[0000]=0，什么都没盖，也没花钱。',
    formula: 'dp[0]=0',
  }]
  let table: readonly number[] = start
  const outcome = (before: number, updated: boolean) => {
    if (!updated) return `已有更省或一样的 ${before}，不更新。`
    return before < 0 ? '这是第一次盖到这个集合，记下来。' : `比原来的 ${before} 省，更新。`
  }
  for (const event of run.events) {
    table = event.table
    const [from, to] = [place(event.covered), place(event.next)]
    const arrows: Arrow[] = [{ from, to, kind: event.updated ? 'chosen' : 'source' }]
    const { cover, cost: price } = choices[event.choice]
    frames.push({
      values: grid(table),
      states: { ...settled(table), [key(from.r, from.c)]: 'source', [key(to.r, to.c)]: 'current' },
      active: to,
      arrows,
      prop: {
        kind: 'tracks',
        rows: [shelf('已盖 S', event.covered, width, 'plain'), shelf(`选择 ${letter(event.choice)}`, cover, width, 'current'), shelf('按位或', event.next, width, 'chosen')],
      },
      caption: `已盖 ${binary(event.covered, width)}，再用<b>选择 ${letter(event.choice)}</b>：${binary(event.covered, width)} | ${binary(cover, width)} = <b>${binary(event.next, width)}</b>，代价 ${event.candidate - price}+${price}=<b>${event.candidate}</b>。${outcome(event.before, event.updated)}`,
      formula: `dp[S\\,|\\,c_{${letter(event.choice)}}]=\\min(\\cdot,\\,${event.candidate - price}+${price})`,
    })
  }
  const end = place(full)
  frames.push({
    values: grid(table),
    states: { ...settled(table), [key(end.r, end.c)]: cost < 0 ? 'invalid' : 'chosen' },
    prop: { kind: 'tracks', rows: [shelf('全集', full, width, cost < 0 ? 'plain' : 'chosen')] },
    caption: cost < 0 ? '全集 1111 始终没有盖到，这组选择<b>盖不满</b>。' : `全集 1111 的最小代价是 <b>${cost}</b>。`,
    formula: `dp[2^4-1]=${cost < 0 ? '\\infty' : cost}`,
  })
  return {
    rows: 4,
    cols: 4,
    cell: 52,
    rowHeaderLabels: ['00··', '01··', '10··', '11··'],
    colHeaderLabels: ['··00', '··01', '··10', '··11'],
    frames,
  }
}

export function toBits(value: number, width: number): number[] {
  return Array.from({ length: width }, (_, index) => (value >> index) & 1)
}
