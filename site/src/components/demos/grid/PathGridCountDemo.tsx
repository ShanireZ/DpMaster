import { useMemo, useState } from 'react'
import { solveGridPathCount } from '../../../algorithms/grid-path/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { GridField, RangeField } from '../console/fields.tsx'
import { between, list, resized } from '../console/random.ts'
import { gridCount2D } from './pathSolver'

/** 1 能走，0 是障礙。 */
type Cells = number[][]

const EXAMPLES: ConsoleExample<Cells>[] = [
  { name: '中间有块石头', value: [[1, 1, 1, 1], [1, 0, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]] },
  { name: '没有障碍', value: list(4, () => list(4, () => 1)) },
  { name: '只剩一条路', value: [[1, 0, 1, 1], [1, 1, 1, 0], [1, 0, 1, 1]] },
  { name: '被堵死了', value: [[1, 1, 0, 1], [1, 0, 1, 1], [0, 1, 1, 1]] },
]
const ends = (cells: Cells) => (r: number, c: number) => (r === 0 && c === 0 ? '起' : r === cells.length - 1 && c === cells[0].length - 1 ? '终' : null)
/** 起點和終點永遠能走。 */
const open = (cells: Cells): Cells => cells.map((row, r) => row.map((value, c) => (ends(cells)(r, c) === null ? value : 1)))
const holes = (cells: Cells) => new Set(cells.flatMap((row, r) => row.flatMap((value, c) => (value === 0 ? [`${r + 1},${c + 1}`] : []))))

/** 數網格路徑：每格等於上方加左方，障礙格是 0。 */
export default function PathGridCountDemo() {
  const [cells, setCells] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const rows = cells.length
  const cols = cells[0].length
  const model = useMemo(() => gridCount2D(rows, cols, holes(cells)), [cells, rows, cols])
  const all = solveGridPathCount(rows, cols, new Set()).count
  const left = solveGridPathCount(rows, cols, holes(cells)).count
  const size = (r: number, c: number) => {
    setSelected(null)
    setCells(open(resized(cells, r, c, () => 1)))
  }

  return (
    <DemoConsole
      label="网格路径计数推演"
      value={cells}
      onChange={(next) => {
        setSelected(null)
        setCells(next)
      }}
      examples={EXAMPLES}
      random={() => {
        const cs = between(3, 6)
        return open(list(between(3, 5), () => list(cs, () => (Math.random() < 0.2 ? 0 : 1))))
      }}
      panel={(
        <>
          <GridField label="点一格放上或搬走石头" cells={cells} flips locked={ends(cells)} selected={selected} onSelect={setSelected} onChange={setCells} />
          <RangeField label="行数" value={rows} min={2} max={5} onChange={(next) => size(next, cols)} />
          <RangeField label="列数" value={cols} min={2} max={6} onChange={(next) => size(rows, next)} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        {left === 0 ? (
          <>从起点到终点<b className="bad">无路可走</b>，原来的 <b className="bad">{all}</b> 条路都被石头挡住了。</>
        ) : left < all ? (
          <>从起点到终点有 <b className="ok">{left}</b> 条路，石头挡掉了 <b className="bad">{all - left}</b> 条。</>
        ) : (
          <>从起点到终点有 <b className="ok">{left}</b> 条路，没有一条被挡住。</>
        )}
      </p>
    </DemoConsole>
  )
}
