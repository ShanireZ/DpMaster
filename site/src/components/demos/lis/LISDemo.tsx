import { useMemo, useState } from 'react'
import { solveLis } from '../../../algorithms/lis/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { EXAMPLES, random } from './examples.ts'
import { lisNaive } from './lisSolver'

/** O(n²) 的最長上升子序列：每個數往左找能接的、鏈最長的那一個。 */
export default function LISDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => lisNaive(values), [values])
  const { length, indices } = useMemo(() => solveLis(values), [values])

  return (
    <DemoConsole
      label="最长上升子序列推演"
      value={values}
      onChange={(next) => {
        setSelected(null)
        setValues(next)
      }}
      examples={EXAMPLES}
      random={random}
      panel={<ListField label="数组 a" values={values} min={1} max={20} least={2} most={10} selected={selected} onSelect={setSelected} onChange={setValues} create={() => 10} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        最长上升子序列 <b className="ok">长度 {length}</b>，其中一条是 <b className="ok">{indices.map((i) => values[i]).join(' < ')}</b>。
      </p>
    </DemoConsole>
  )
}
