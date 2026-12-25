import { useMemo, useState } from 'react'
import { solveLinearFsm } from '../../../algorithms/linear-fsm/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fsmPickTable } from './fsmSolver'

const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '隔一个选一个', value: [1, 2, 3, 1] },
  { name: '最大的在中间', value: [2, 7, 9, 3, 1] },
  { name: '贪心会选错', value: [8, 9, 8, 1] },
  { name: '一路递增', value: [1, 2, 3, 4, 5] },
]

/** 不相鄰選數：每個位置只有「不選」和「選」兩個狀態。 */
export default function StateMachineDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => fsmPickTable(values), [values])

  return (
    <DemoConsole
      label="不相邻选数推演"
      value={values}
      onChange={(next) => {
        setSelected(null)
        setValues(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(4, 9), () => between(1, 20))}
      panel={<ListField label="数组 a" values={values} min={1} max={20} least={2} most={9} selected={selected} onSelect={setSelected} onChange={setValues} create={() => 5} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">任意两个都不相邻，最大的和是 <b className="ok">{solveLinearFsm(values).value}</b>。</p>
    </DemoConsole>
  )
}
