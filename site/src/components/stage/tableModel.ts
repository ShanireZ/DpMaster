import type { Arrow, CellRef, VizModel } from '../dp-engine/types.ts'
import { key } from '../dp-engine/types.ts'
import type { TableStage, TableStageArc } from './stageTypes.ts'

/** 與平面表相同的數值寫法：空格為「·」，負無窮大為「−∞」。 */
export function formatCell(value: number | null): string {
  if (value === null) return '·'
  if (value <= -1e8) return '−∞'
  return String(value)
}

function clampIndex(model: VizModel, index: number): number {
  return Math.max(0, Math.min(model.frames.length - 1, index))
}

function toArc(arrow: Arrow, below: boolean): TableStageArc {
  return { from: arrow.from, to: arrow.to, chosen: arrow.kind === 'chosen', below }
}

/** 把演算法的一影格翻成舞台上的格子與弧線；不含任何幾何。 */
export function describeTable(model: VizModel, index: number): TableStage {
  const frame = model.frames[clampIndex(model, index)]
  return {
    rows: model.rows,
    cols: model.cols,
    cells: frame.values.flatMap((row, r) =>
      row.map((value, c) => ({
        r,
        c,
        text: formatCell(value),
        state: frame.states[key(r, c)] ?? 'idle',
      })),
    ),
    below: frame.below?.map((row) => row.map(formatCell)) ?? null,
    arcs: [
      ...(frame.arrows ?? []).map((arrow) => toArc(arrow, false)),
      ...(frame.belowArrows ?? []).map((arrow) => toArc(arrow, true)),
    ],
    active: frame.active ?? null,
  }
}

/**
 * 寫入某格的影格。已有值：目前這一步以前最後一次寫入（沒有就是初始影格）；
 * 還是空格：之後第一次寫入（永遠不會寫入則回傳 -1）。
 */
export function writerIndex(model: VizModel, index: number, cell: CellRef): number {
  const at = clampIndex(model, index)
  const writes = (i: number) => {
    const active = model.frames[i].active
    return active?.r === cell.r && active.c === cell.c
  }
  if ((model.frames[at].values[cell.r]?.[cell.c] ?? null) !== null) {
    for (let i = at; i >= 0; i--) if (writes(i)) return i
    return 0
  }
  for (let i = at + 1; i < model.frames.length; i++) if (writes(i)) return i
  return -1
}

/** 某格的來龍：寫入它那一步的弧線。初始格與空格沒有來源。 */
export function originsOf(model: VizModel, index: number, cell: CellRef): TableStageArc[] {
  const filled = (model.frames[clampIndex(model, index)].values[cell.r]?.[cell.c] ?? null) !== null
  if (!filled) return []
  const writer = writerIndex(model, index, cell)
  if (writer <= 0) return []
  return describeTable(model, writer).arcs.filter((arc) => arc.to.r === cell.r && arc.to.c === cell.c)
}
