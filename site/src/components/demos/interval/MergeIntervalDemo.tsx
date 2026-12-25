import { useMemo, useState } from 'react'
import { solveTakeEnds } from '../../../algorithms/interval-merge/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { takeEnds } from './mergeSolver'

const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '先拿小的，逼对手让出 9', value: [3, 9, 1, 2] },
  { name: '两端都大', value: [8, 2, 3, 9] },
  { name: '先手反而输', value: [1, 20, 2] },
  { name: '六个数', value: [4, 7, 2, 9, 5, 1] },
]

/** 兩人輪流從兩端取數：拿到的減去對手接下來的淨勝，取較大的。 */
export default function MergeIntervalDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => takeEnds(values), [values])
  const { first, total } = useMemo(() => solveTakeEnds(values), [values])

  return (
    <DemoConsole
      label="两端取数推演"
      value={values}
      onChange={(next) => {
        setSelected(null)
        setValues(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(4, 6), () => between(1, 15))}
      panel={<ListField label="一排数字" values={values} min={1} max={30} least={3} most={6} selected={selected} onSelect={setSelected} onChange={setValues} create={() => 4} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        两人都不出错，先手得 <b className={first * 2 >= total ? 'ok' : 'bad'}>{first}</b>，后手得 {total - first}。
      </p>
    </DemoConsole>
  )
}
