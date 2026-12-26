import { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { StagePair } from '../../stage/StageTable.tsx'
import type { VizModel } from '../../dp-engine/types'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { knapsack1D } from './solvers'

interface Params {
  w: number
  v: number
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '同一件装了三次', value: { w: 2, v: 3, cap: 6 } },
  { name: '物品越轻错得越多', value: { w: 1, v: 2, cap: 8 } },
  { name: '容量不够重复装', value: { w: 4, v: 5, cap: 6 } },
]

const random = (): Params => ({ w: between(1, 3), v: between(1, 9), cap: between(6, 12) })

const finalValue = (model: VizModel, cap: number) => model.frames.at(-1)!.values[0][cap] ?? 0

/** 單件物品的逆推（正確）與正推（錯誤）：同一條播放軌，看它們在哪一步分道揚鑣。 */
export default function ForwardBugDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { w, v, cap } = params
  const [reverse, forward] = useMemo(
    () => [knapsack1D([{ w, v }], cap, 'reverse'), knapsack1D([{ w, v }], cap, 'forward')],
    [w, v, cap],
  )
  const wrong = finalValue(forward, cap)
  const times = Math.round(wrong / v)

  return (
    <DemoConsole
      label="逆推与正推对照"
      value={params}
      onChange={setParams}
      examples={EXAMPLES}
      random={random}
      panel={(
        <>
          <NumberTable
            label="只有一件物品"
            unit="物品"
            columns={[
              { key: 'w', label: '重量 w', min: 1, max: cap },
              { key: 'v', label: '价值 v', min: 1, max: 30 },
            ]}
            rows={[{ w, v }]}
            selected={selected}
            onSelect={setSelected}
            onChange={([item]) => setParams({ ...item, cap })}
          />
          <RangeField
            label="背包容量 m"
            value={cap}
            min={2}
            max={12}
            onChange={(next) => setParams({ v, cap: next, w: Math.min(w, next) })}
          />
        </>
      )}
    >
      <StagePair
        sides={[
          { title: <span data-tone="ok"><Check size={16} aria-hidden="true" /> 逆推</span>, model: reverse },
          { title: <span data-tone="bad"><X size={16} aria-hidden="true" /> 正推</span>, model: forward },
        ]}
        selected={selected}
        onSelect={setSelected}
      />
      <p className="demo-console__result">
        {times > 1
          ? <>逆推 <b className="ok">f[{cap}] = {finalValue(reverse, cap)}</b>，只装 1 件；正推 <b className="bad">f[{cap}] = {wrong}</b>，同一件被装了 <b className="bad">{times}</b> 次。</>
          : <>逆推 <b className="ok">f[{cap}] = {finalValue(reverse, cap)}</b>，正推 <b className="bad">f[{cap}] = {wrong}</b>。容量放不下第二件，所以两边碰巧一样。</>}
      </p>
    </DemoConsole>
  )
}
