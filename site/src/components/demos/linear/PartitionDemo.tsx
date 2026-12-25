import { useMemo, useState } from 'react'
import { solveIntegerPartition } from '../../../algorithms/linear-count/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { integerPartition } from './countSolver'

const EXAMPLES: ConsoleExample<number>[] = [
  { name: '拆分 5', value: 5 },
  { name: '拆分 3，能一眼数完', value: 3 },
  { name: '拆分 8', value: 8 },
]

/** 整數劃分：完全不用 j，或者先用一個 j，兩種情形相加。 */
export default function PartitionDemo() {
  const [total, setTotal] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => integerPartition(total), [total])

  return (
    <DemoConsole
      label="整数划分推演"
      value={total}
      onChange={(next) => {
        setSelected(null)
        setTotal(next)
      }}
      examples={EXAMPLES}
      random={() => between(2, 8)}
      panel={<RangeField label="要拆的数 N" value={total} min={2} max={8} onChange={setTotal} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        把 {total} 拆成几个正整数，不管顺序，共有 <b className="ok">{solveIntegerPartition(total).count}</b> 种拆法。
      </p>
    </DemoConsole>
  )
}
