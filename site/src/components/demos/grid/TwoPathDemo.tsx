import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { GridField, RangeField } from '../console/fields.tsx'
import { between, list, resized } from '../console/random.ts'
import { twoPath2D } from './twoPathSolver'

const EXAMPLES: ConsoleExample<number[][]>[] = [
  { name: '3×3 的格子', value: [[1, 2, 3], [2, 5, 1], [3, 1, 4]] },
  { name: '先走最好的一条会输', value: [[2, 0, 2, 2], [1, 2, 2, 0], [1, 2, 1, 1], [2, 1, 0, 0]] },
  { name: '中间最值钱', value: [[1, 1, 1], [1, 9, 1], [1, 1, 1]] },
]

const random = () => {
  const cols = between(3, 4)
  return list(between(3, 4), () => list(cols, () => between(0, 9)))
}

/** 雙線程（傳紙條）：兩條路同步從左上走到右下，按步數壓成 dp[k][x1][x2]，同格權值只算一次。 */
export default function TwoPathDemo() {
  const [cells, setCells] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => twoPath2D(cells), [cells])
  const change = (next: number[][]) => {
    if (next[0].length !== cells[0].length) setSelected(null)
    setCells(next)
  }
  const size = (rows: number, cols: number) => change(resized(cells, rows, cols, (r, c) => ((r + c) % 5) + 1))

  return (
    <DemoConsole
      label="两条路同时走的推演"
      value={cells}
      onChange={(next) => {
        setSelected(null)
        setCells(next)
      }}
      examples={EXAMPLES}
      random={random}
      panel={(
        <>
          <GridField label="每格的权值" cells={cells} flips={false} max={20} selected={selected} onSelect={setSelected} onChange={change} />
          <RangeField label="行数" value={cells.length} min={2} max={4} onChange={(rows) => size(rows, cells[0].length)} />
          <RangeField label="列数" value={cells[0].length} min={2} max={4} onChange={(cols) => size(cells.length, cols)} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
