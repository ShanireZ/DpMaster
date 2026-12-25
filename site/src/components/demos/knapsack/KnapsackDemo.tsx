import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { knapsack1D } from './solvers.ts'
import type { Item } from './solvers.ts'

interface Params {
  items: Item[]
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '两种物品', value: { items: [{ w: 2, v: 3 }, { w: 3, v: 5 }], cap: 9 } },
  { name: '同一种一直拿', value: { items: [{ w: 2, v: 5 }, { w: 3, v: 6 }], cap: 8 } },
  { name: '单价高却不划算', value: { items: [{ w: 4, v: 9 }, { w: 3, v: 6 }], cap: 6 } },
  { name: '装不满', value: { items: [{ w: 4, v: 7 }, { w: 5, v: 8 }], cap: 7 } },
]

const COLUMNS = [
  { key: 'w', label: '重量 w', min: 1, max: 60 },
  { key: 'v', label: '价值 v', min: 1, max: 999 },
] as const

const random = (): Params => ({
  items: list(between(2, 4), () => ({ w: between(1, 6), v: between(1, 12) })),
  cap: between(6, 12),
})

/** 完全揹包：一維陣列由小到大推，同一種物品可以一再裝入。 */
export default function KnapsackDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const model = useMemo(() => knapsack1D(items, cap, 'complete'), [items, cap])

  return (
    <DemoConsole
      label="完全背包推演"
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
            label="物品（每种无限件）"
            unit="物品"
            columns={COLUMNS}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next })}
            create={() => ({ w: 2, v: 3 })}
            minRows={1}
            maxRows={8}
          />
          <RangeField label="背包容量 m" value={cap} min={1} max={60} onChange={(next) => setParams({ ...params, cap: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
