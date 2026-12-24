/** 立體表與平面資料表共用的版面尺寸（CSS 像素＝世界單位）。 */
export const HEAD_ROW = 46
export const HEAD_COL = 30
/** 上方留給弧線的高度。 */
export const ARC_HEADROOM = 56
/** 上一層表比本層低多少、往前錯開多少。 */
export const LAYER_DROP = 46
export const LAYER_GAP = 34

export function tableDepth(rows: number, cell: number, layered: boolean): number {
  return HEAD_COL + rows * cell + (layered ? rows * cell + LAYER_GAP : 0)
}

/** 舞台高度：俯視時整張表放得下，斜視時弧線與升起的格子也不會被裁掉。 */
export function stageHeight(rows: number, cell: number, layered: boolean): number {
  return Math.max(210, tableDepth(rows, cell, layered) + ARC_HEADROOM)
}

export function stageWidth(cols: number, cell: number): number {
  return HEAD_ROW + cols * cell + 12
}
