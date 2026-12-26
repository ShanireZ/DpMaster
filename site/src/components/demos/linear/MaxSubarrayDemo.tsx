import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { kadane, kadaneAnswer } from './maxsegSolver'

const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '负数夹在中间', value: [-2, 11, -4, 13, -5, -2] },
  { name: '断开又重来', value: [4, -1, 2, 1, -5, 4] },
  { name: '全是负数', value: [-3, -1, -4, -1, -5] },
]

/** 最大子段和：接著前一段，或從自己重新開始，取較大的。 */
export default function MaxSubarrayDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => kadane(values), [values])

  return (
    <DemoConsole
      label="最大子段和推演"
      value={values}
      onChange={(next) => {
        setSelected(null)
        setValues(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(5, 8), () => between(-9, 14))}
      panel={<ListField label="数组 a，可以是负数" values={values} min={-9} max={14} least={2} most={8} selected={selected} onSelect={setSelected} onChange={setValues} create={() => 1} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        {values.every((value) => value < 0) ? (
          <>最大子段和 <b className="ok">{kadaneAnswer(values)}</b>，全是负数时就是最大的那一个。</>
        ) : (
          <>最大子段和 <b className="ok">{kadaneAnswer(values)}</b>，也就是 dp 整行里最大的数。</>
        )}
      </p>
    </DemoConsole>
  )
}
