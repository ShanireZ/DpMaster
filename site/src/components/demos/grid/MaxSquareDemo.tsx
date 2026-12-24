import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { GridField, RangeField } from '../console/fields.tsx'
import { between, list, resized } from '../console/random.ts'
import { maxSquare2D } from './maxSquareSolver'

const EXAMPLES: ConsoleExample<number[][]>[] = [
  { name: '藏着一个 3×3', value: [[1, 0, 1, 1, 0], [1, 1, 1, 1, 0], [0, 1, 1, 1, 1], [1, 1, 1, 1, 1]] },
  { name: '正中间有个洞', value: list(5, (r) => list(5, (c) => (r === 2 && c === 2 ? 0 : 1))) },
  { name: '全是 1', value: list(4, () => list(4, () => 1)) },
  { name: '黑白相间', value: list(4, (r) => list(4, (c) => (r + c) % 2)) },
]

const random = () => {
  const cols = between(4, 6)
  return list(between(4, 5), () => list(cols, () => (Math.random() < 0.78 ? 1 : 0)))
}

/** 最大正方形：點格子翻 0↔1，逐格填 dp[i][j]＝以 (i,j) 為右下角的最大全 1 正方形邊長。 */
export default function MaxSquareDemo() {
  const [cells, setCells] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => maxSquare2D(cells), [cells])
  const change = (next: number[][]) => {
    if (next[0].length !== cells[0].length) setSelected(null)
    setCells(next)
  }
  const size = (rows: number, cols: number) => change(resized(cells, rows, cols, () => 1))

  return (
    <DemoConsole
      label="最大正方形推演"
      value={cells}
      onChange={(next) => {
        setSelected(null)
        setCells(next)
      }}
      examples={EXAMPLES}
      random={random}
      panel={(
        <>
          <GridField label="0/1 矩阵，点一下翻转" cells={cells} flips selected={selected} onSelect={setSelected} onChange={change} />
          <RangeField label="行数" value={cells.length} min={2} max={6} onChange={(rows) => size(rows, cells[0].length)} />
          <RangeField label="列数" value={cells[0].length} min={2} max={6} onChange={(cols) => size(cells.length, cols)} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
