import type { CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { Track } from '../../stage/stageTypes.ts'
import { bitmaskBits, bitmaskPopcount } from '../../../algorithms/bitmask-subset/index.ts'
import { recordBitmaskSubsets } from '../../../algorithms/bitmask-subset/internal.ts'

export interface SubsetStep {
  T: number
  step: number
  prevT: number
  isFirst: boolean
}

export function enumerateSubsets(source: number): SubsetStep[] {
  return recordBitmaskSubsets(source).events.map((event) => ({
    T: event.subset,
    step: event.step,
    prevT: event.previous,
    isFirst: event.first,
  }))
}

export function toBits(value: number, width: number): number[] {
  return bitmaskBits(value, width)
}

export function popcount(value: number): number {
  return bitmaskPopcount(value)
}

const binary = (mask: number, width: number) => mask.toString(2).padStart(width, '0')

function digits(label: string, mask: number, width: number, tone: 'current' | 'chosen' | 'plain'): Track {
  return {
    key: label,
    label,
    length: width,
    pieces: toBits(mask, width).reverse().map((bit) => ({ id: null, w: 1, text: String(bit), tone: bit ? tone : 'ghost' })),
  }
}

/** 每列是一個子集，由上往下就是 T=(T−1)&S 依次落到的位置。 */
export function subsetTable(source: number, width: number): VizModel {
  const steps = enumerateSubsets(source)
  const values = steps.map(() => Array<number | null>(width).fill(null))
  const frames = steps.map(({ T, prevT, isFirst }, r): Frame => {
    const bits = toBits(T, width).reverse()
    values[r] = bits
    const states: Record<string, CellState> = {}
    for (let row = 0; row <= r; row++) for (let c = 0; c < width; c++) states[key(row, c)] = values[row][c] ? (row === r ? 'current' : 'chosen') : 'settled'
    return {
      values: values.map((row) => row.slice()),
      states,
      active: { r, c: 0 },
      prop: {
        kind: 'tracks',
        rows: isFirst
          ? [digits('母集 S', source, width, 'plain'), digits('T', T, width, 'chosen')]
          : [digits('T−1', prevT - 1, width, 'current'), digits('母集 S', source, width, 'plain'), digits('按位与', T, width, 'chosen')],
      },
      caption: isFirst
        ? `<b>第一个</b>子集就是 S 自己：${binary(source, width)}。`
        : `${binary(prevT, width)} 减 1 得 ${binary(prevT - 1, width)}，再与 S=${binary(source, width)} 按位与，落到 <b>${binary(T, width)}</b>。`,
      formula: isFirst ? 'T=S' : `T=(${binary(prevT, width)}-1)\\ \\&\\ ${binary(source, width)}=${binary(T, width)}`,
    }
  })
  return {
    rows: steps.length,
    cols: width,
    cell: steps.length > 7 ? 38 : 48,
    rowHeaderLabels: steps.map((_, r) => `第${r + 1}个`),
    colHeaderLabels: Array.from({ length: width }, (_, i) => `位${width - 1 - i}`),
    frames,
  }
}
