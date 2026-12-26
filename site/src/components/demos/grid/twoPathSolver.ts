import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import { recordTwoPath } from '../../../algorithms/two-path/internal.ts'

export function twoPath2D(grid: number[][]): VizModel {
  const run = recordTwoPath(grid)
  const rows = grid.length
  const columns = grid[0].length
  const render: (number | null)[][] = Array.from({ length: rows }, () => Array<number | null>(rows).fill(null))
  const snap = (): (number | null)[][] => render.map((row) => row.slice())
  const prop = (walkers: [[number, number], [number, number]] | null): Frame['prop'] =>
    ({ kind: 'field', cells: grid, holes: false, square: null, walkers })
  // 上一層 k−1 的完整快照：舞台把它壓在本層下方，來源箭頭從那裡出發。
  let below: (number | null)[][] | undefined
  const frames: Frame[] = [{
    values: snap(),
    states: {},
    prop: prop([[0, 0], [0, 0]]),
    caption: '<b>准备</b>：两条路同时从左上角 (0,0) 出发，走了 k 步都在反对角线 x+y=k 上。表格的行、列分别是两条路当前的行号。',
    formula: 'dp[k][x_1][x_2]=\\max_{\\text{四个来源}}dp[k-1][p][q]+\\text{新到格子的权值}',
  }]
  let shownStep = -1
  for (const event of run.events) {
    if (event.step !== shownStep) {
      if (shownStep >= 0) below = snap()
      for (const row of render) row.fill(null)
      shownStep = event.step
    }
    render[event.rowOne][event.rowTwo] = event.value
    const states: Record<string, CellState> = {}
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < rows; column++) {
        if (render[row][column] !== null) states[key(row, column)] = 'settled'
      }
    }
    states[key(event.rowOne, event.rowTwo)] = 'current'
    const arrows: Arrow[] = []
    if (below) {
      for (const r of [event.rowOne - 1, event.rowOne]) {
        for (const c of [event.rowTwo - 1, event.rowTwo]) {
          if (r < 0 || c < 0 || below[r][c] === null) continue
          const chosen = r === event.previousRowOne && c === event.previousRowTwo
          arrows.push({
            from: { r, c },
            to: { r: event.rowOne, c: event.rowTwo },
            kind: chosen ? 'chosen' : 'source',
          })
        }
      }
    }
    const one = `(${event.rowOne},${event.columnOne})`
    const two = `(${event.rowTwo},${event.columnTwo})`
    const caption = event.step === 0
      ? `<b>第 0 步</b>：两条路都在起点 ${one}，权值 ${event.addition} 只算一次。`
      : event.sameCell
        ? `<b>第 ${event.step} 步</b>：两条路都在 ${one}，权值 ${event.addition} 只算一次。加上上一步的最大值 <b>${event.previousValue}</b>，得到 <b>${event.value}</b>。`
        : `<b>第 ${event.step} 步</b>：路径 1 在 ${one}，路径 2 在 ${two}，两格的权值合计 ${event.addition}。加上上一步的最大值 <b>${event.previousValue}</b>，得到 <b>${event.value}</b>。`
    frames.push({
      values: snap(),
      states,
      active: { r: event.rowOne, c: event.rowTwo },
      belowArrows: arrows,
      below,
      prop: prop([[event.rowOne, event.columnOne], [event.rowTwo, event.columnTwo]]),
      caption,
      formula: `dp[${event.step}][${event.rowOne}][${event.rowTwo}]=${event.previousValue}+${event.addition}=${event.value}`,
    })
  }
  const finalStates: Record<string, CellState> = {}
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < rows; column++) {
      if (render[row][column] !== null) finalStates[key(row, column)] = 'settled'
    }
  }
  finalStates[key(rows - 1, rows - 1)] = 'chosen'
  const lastStep = rows + columns - 2
  frames.push({
    values: snap(),
    states: finalStates,
    below,
    prop: prop([[rows - 1, columns - 1], [rows - 1, columns - 1]]),
    caption: `<b>终点</b>：两条路都到达 (${rows - 1},${columns - 1})，合计的最大权值是 <b>${run.result.value}</b>。`,
    formula: `dp[${lastStep}][${rows - 1}][${rows - 1}]=${run.result.value}`,
  })
  return {
    rows,
    cols: rows,
    cell: 46,
    rowHeaderLabels: Array.from({ length: rows }, (_, row) => `x1=${row}`),
    colHeaderLabels: Array.from({ length: rows }, (_, row) => `x2=${row}`),
    rowHeaderTitle: '路径 1',
    colHeaderTitle: '路径 2',
    frames,
  }
}
