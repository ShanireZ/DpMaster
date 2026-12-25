import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { EXAMPLES, random } from './examples.ts'
import { lisTails } from './lisSolver'

/** O(n log n)：tails 記著每種長度最小的結尾，每個數只追加或替換一格。 */
export default function LISPatienceDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => lisTails(values), [values])

  return (
    <DemoConsole
      label="耐心排序推演"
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
    </DemoConsole>
  )
}
