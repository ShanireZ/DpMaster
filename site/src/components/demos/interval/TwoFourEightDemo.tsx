import { useMemo, useState } from 'react'
import { solveMerge248 } from '../../../algorithms/interval-merge/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { merge248 } from './mergeSolver'

const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '整排合不到底', value: [1, 1, 2, 2] },
  { name: '一路合到 4', value: [1, 1, 2, 2, 2] },
  { name: '越滚越大', value: [2, 1, 1, 3] },
  { name: '一对都没有', value: [1, 2, 3, 4] },
]

/** 相鄰相等的兩塊併成大一號的：左右兩段要先各自併成同一個數。 */
export default function TwoFourEightDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => merge248(values), [values])
  const best = useMemo(() => solveMerge248(values).value, [values])

  return (
    <DemoConsole
      label="248 合并推演"
      value={values}
      onChange={(next) => {
        setSelected(null)
        setValues(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(4, 6), () => between(1, 3))}
      panel={<ListField label="一排数字" values={values} min={1} max={9} least={3} most={6} selected={selected} onSelect={setSelected} onChange={setValues} create={() => 1} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        能合出的最大数字是 <b className="ok">{best}</b>。
      </p>
    </DemoConsole>
  )
}
