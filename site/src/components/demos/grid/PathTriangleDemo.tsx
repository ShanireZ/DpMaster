import { useMemo, useState } from 'react'
import { solveTrianglePath } from '../../../algorithms/grid-path/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { GridField, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { triangle2D } from './pathSolver'

const EXAMPLES: ConsoleExample<number[][]>[] = [
  { name: '四行', value: [[3], [6, 5], [3, 8, 2], [2, 7, 4, 5]] },
  { name: '只看眼前会选错', value: [[1], [9, 2], [1, 1, 8], [1, 1, 2, 9]] },
  { name: '五行', value: [[7], [3, 8], [8, 1, 0], [2, 7, 4, 4], [4, 5, 2, 6, 5]] },
]
const resize = (rows: number, from: number[][]) => list(rows, (r) => list(r + 1, (c) => from[r]?.[c] ?? ((r + c) % 9) + 1))

/** 數字三角形：從最底行往上，每格加上下面兩格裡較大的。 */
export default function PathTriangleDemo() {
  const [cells, setCells] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => triangle2D(cells), [cells])

  return (
    <DemoConsole
      label="数字三角形推演"
      value={cells}
      onChange={(next) => {
        setSelected(null)
        setCells(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(3, 5), (r) => list(r + 1, () => between(0, 20)))}
      panel={(
        <>
          <GridField label="三角形的数，靠左对齐" cells={cells} flips={false} max={20} selected={selected} onSelect={setSelected} onChange={setCells} />
          <RangeField
            label="行数"
            value={cells.length}
            min={2}
            max={5}
            onChange={(rows) => {
              setSelected(null)
              setCells(resize(rows, cells))
            }}
          />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">每步去正下方或右下方，最大的路径和是 <b className="ok">{solveTrianglePath(cells).value}</b>。</p>
    </DemoConsole>
  )
}
