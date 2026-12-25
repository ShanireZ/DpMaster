import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { dependencyKnapsack, enumCombos } from './dependencySolver.ts'
import type { Master } from './dependencySolver.ts'
import { fit } from './fit.ts'

interface Params {
  /** 0 號是主件，其餘是附件。 */
  items: Master[]
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '主件带两个附件', value: { items: [{ w: 2, v: 3 }, { w: 2, v: 4 }, { w: 3, v: 5 }], cap: 7 } },
  { name: '主件不值钱也得买', value: { items: [{ w: 3, v: 1 }, { w: 2, v: 9 }, { w: 4, v: 8 }], cap: 6 } },
  { name: '只买得起主件', value: { items: [{ w: 4, v: 6 }, { w: 3, v: 5 }, { w: 5, v: 9 }], cap: 5 } },
]

const NAMES = ['主件', '附件 1', '附件 2']

const random = (): Params => ({
  items: list(3, () => ({ w: between(1, 4), v: between(1, 9) })),
  cap: between(5, 12),
})

/** 有依賴的揹包：附件跟著主件走，枚舉出來的組合就是同一組裡的選項。 */
export default function KnapsackDependencyDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items: [master, ...acc], cap } = params
  const model = useMemo(() => dependencyKnapsack(params.items[0], params.items.slice(1), params.cap), [params])
  const combos = enumCombos(master, acc)
  const best = model.frames.at(-1)!.values[1][cap]

  return (
    <DemoConsole
      label="有依赖的背包推演"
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
            label="主件与附件"
            unit="物品"
            names={NAMES}
            columns={[
              { key: 'w', label: '费用 w', min: 1, max: cap },
              { key: 'v', label: '价值 v', min: 1, max: 30 },
            ]}
            rows={params.items}
            selected={selected}
            onSelect={setSelected}
            onChange={(items) => setParams({ ...params, items })}
          />
          <RangeField label="背包容量 W" value={cap} min={2} max={12} onChange={(next) => setParams({ items: fit(params.items, next), cap: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <table className="stage-data demo-combos">
        <caption>同一组里的 {combos.length} 个选项，至多选一个</caption>
        <thead>
          <tr><th scope="col">组合</th>{combos.map(({ label }) => <th key={label} scope="col">{label}</th>)}</tr>
        </thead>
        <tbody>
          <tr><th scope="row">费用</th>{combos.map(({ label, w }) => <td key={label} data-state={w > cap ? 'invalid' : undefined}>{w}{w > cap && ' 超'}</td>)}</tr>
          <tr><th scope="row">价值</th>{combos.map(({ label, w, v }) => <td key={label} data-state={w <= cap && v === best ? 'chosen' : undefined}>{v}</td>)}</tr>
        </tbody>
      </table>
    </DemoConsole>
  )
}
