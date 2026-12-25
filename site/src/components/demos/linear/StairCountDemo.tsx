import { useMemo, useState } from 'react'
import { solveStairCount } from '../../../algorithms/linear-count/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { stairCount } from './countSolver'

const EXAMPLES: ConsoleExample<number>[] = [
  { name: '五级台阶', value: 5 },
  { name: '两级，最小的一步', value: 2 },
  { name: '十二级，越长越快', value: 12 },
]

/** 數樓梯：最後一步跨一級或兩級，兩邊的走法數相加。 */
export default function StairCountDemo() {
  const [steps, setSteps] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => stairCount(steps), [steps])

  return (
    <DemoConsole
      label="数楼梯推演"
      value={steps}
      onChange={(next) => {
        setSelected(null)
        setSteps(next)
      }}
      examples={EXAMPLES}
      random={() => between(2, 12)}
      panel={<RangeField label="台阶数 n" value={steps} min={2} max={12} onChange={setSteps} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">走到第 {steps} 级共有 <b className="ok">{solveStairCount(steps).count}</b> 种走法。</p>
    </DemoConsole>
  )
}
