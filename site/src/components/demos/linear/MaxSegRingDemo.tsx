import { useMemo, useState } from 'react'
import { StagePair } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { kadane, kadaneAnswer, minSegAnswer, minSegViz } from './maxsegSolver'

const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '跨过首尾更好', value: [2, -1, 2, -1, 2] },
  { name: '首尾各一大块', value: [8, -4, -3, -4, 8] },
  { name: '不用跨首尾', value: [-1, 5, 6, -2, -3] },
  { name: '全是正数', value: [3, 1, 4, 2] },
  { name: '全是负数', value: [-3, -1, -4, -2] },
]

/** 環形最大子段：普通做法的最大值，和「整圈減去最小子段」比大小。 */
export default function MaxSegRingDemo() {
  const [values, setValues] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const straight = useMemo(() => kadane(values), [values])
  const least = useMemo(() => minSegViz(values), [values])
  const normal = kadaneAnswer(values)
  const total = values.reduce((sum, value) => sum + value, 0)
  const wrapped = total - minSegAnswer(values)
  // 全是正數時整圈本身就是答案；全是負數時最小子段等於整圈，去掉它就一個數都不剩。
  const whole = values.every((value) => value > 0)
  const allNegative = values.every((value) => value < 0)

  return (
    <DemoConsole
      label="环形最大子段对照"
      value={values}
      onChange={(next) => {
        setSelected(null)
        setValues(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(4, 7), () => between(-9, 14))}
      panel={<ListField label="环形数组 a，首尾相接" values={values} min={-9} max={14} least={3} most={7} selected={selected} onSelect={setSelected} onChange={setValues} create={() => 1} />}
    >
      <StagePair
        sides={[{ title: '不跨首尾：求最大子段', model: straight }, { title: '跨过首尾：求最小子段', model: least }]}
        selected={selected}
        onSelect={setSelected}
      />
      <p className="demo-console__result">
        {whole ? (
          <>全是正数，整圈 <b className="ok">{normal}</b> 就是最大，不必绕。</>
        ) : allNegative ? (
          <>全是负数，跨首尾的算法等于一个数都不选，不合题意。答案是最大的那一个数 <b className="ok">{normal}</b>。</>
        ) : (
          <>
            不跨首尾 <b className={normal >= wrapped ? 'ok' : undefined}>{normal}</b>，
            跨过首尾 {total} − ({total - wrapped}) = <b className={wrapped > normal ? 'ok' : undefined}>{wrapped}</b>，
            答案 <b className="ok">{Math.max(normal, wrapped)}</b>。
          </>
        )}
      </p>
    </DemoConsole>
  )
}
