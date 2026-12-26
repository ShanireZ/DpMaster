import { useMemo, useState } from 'react'
import { StagePair } from '../../stage/StageTable.tsx'
import type { VizModel } from '../../dp-engine/types.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fit } from './fit.ts'
import { knapsack1D } from './solvers.ts'
import type { Item } from './solvers.ts'

interface Params {
  items: Item[]
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '多拿几件更值', value: { items: [{ w: 2, v: 3 }, { w: 3, v: 5 }], cap: 9 } },
  { name: '轻的反复装', value: { items: [{ w: 1, v: 2 }, { w: 5, v: 9 }], cap: 8 } },
  { name: '两边一样多', value: { items: [{ w: 3, v: 4 }, { w: 5, v: 7 }], cap: 8 } },
]

const random = (): Params => ({
  items: list(2, () => ({ w: between(1, 4), v: between(1, 12) })),
  cap: between(6, 12),
})

const finalValue = (model: VizModel, cap: number) => model.frames.at(-1)!.values[0][cap] ?? 0

/** 同一段代碼只差循環方向：倒推每件至多一次，正推可以一直取。 */
export default function CompleteContrastDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const [once, many] = useMemo(() => [knapsack1D(items, cap, 'reverse'), knapsack1D(items, cap, 'complete')], [items, cap])
  const [a, b] = [finalValue(once, cap), finalValue(many, cap)]

  return (
    <DemoConsole
      label="01 与完全背包对照"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={EXAMPLES}
      random={random}
      panel={(
        <>
          <NumberTable
            label="两边用同一组物品"
            unit="物品"
            columns={[
              { key: 'w', label: '重量 w', min: 1, max: cap },
              { key: 'v', label: '价值 v', min: 1, max: 30 },
            ]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next })}
          />
          <RangeField label="背包容量 m" value={cap} min={3} max={12} onChange={(next) => setParams({ items: fit(items, next), cap: next })} />
        </>
      )}
    >
      <StagePair
        sides={[
          { title: '逆推 · 01 背包', model: once },
          { title: '正推 · 完全背包', model: many },
        ]}
        selected={selected}
        onSelect={setSelected}
      />
      <p className="demo-console__result">
        {b > a
          ? <>01 背包 <b>f[{cap}] = {a}</b>；完全背包 <b className="ok">f[{cap}] = {b}</b>，重复取同一种物品多得 <b className="ok">{b - a}</b>。</>
          : <>01 背包 <b>f[{cap}] = {a}</b>；完全背包 <b className="ok">f[{cap}] = {b}</b>。这组数据里重复取没有好处，两边一样。</>}
      </p>
    </DemoConsole>
  )
}
