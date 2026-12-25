import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { cost2D } from './cost2dSolver.ts'
import type { C2Item, C2Mode } from './cost2dSolver.ts'

interface Params {
  items: C2Item[]
  a: number
  b: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '两件都装得下', value: { items: [{ a: 1, b: 2, v: 3 }, { a: 2, b: 1, v: 4 }], a: 4, b: 4 } },
  { name: '第二种费用卡住', value: { items: [{ a: 1, b: 3, v: 5 }, { a: 1, b: 2, v: 4 }, { a: 2, b: 1, v: 3 }], a: 5, b: 4 } },
  { name: '一种费用用不完', value: { items: [{ a: 3, b: 1, v: 6 }, { a: 3, b: 1, v: 5 }], a: 4, b: 6 } },
]

const MODES = [
  { id: 'value', label: '求最大价值' },
  { id: 'count', label: '数最多几件' },
]

const random = (): Params => ({
  items: list(between(2, 3), () => ({ a: between(1, 3), b: between(1, 3), v: between(1, 9) })),
  a: between(3, 6),
  b: between(3, 6),
})

const within = (items: readonly C2Item[], a: number, b: number) =>
  items.map((item) => ({ ...item, a: Math.min(item.a, a), b: Math.min(item.b, b) }))

/** 二維費用：每件同時佔兩種容量，兩道量槽一起被填。 */
export default function KnapsackCost2DDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [mode, setMode] = useState('value')
  const [selected, setSelected] = useState<number | null>(null)
  const { items, a, b } = params
  const model = useMemo(() => cost2D(items, a, b, mode as C2Mode), [items, a, b, mode])

  return (
    <DemoConsole
      label="二维费用背包推演"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={EXAMPLES}
      random={random}
      modes={MODES}
      mode={mode}
      onMode={setMode}
      panel={(
        <>
          <NumberTable
            label="物品"
            unit="物品"
            columns={[
              { key: 'a', label: '费用1 a', min: 1, max: a },
              { key: 'b', label: '费用2 b', min: 1, max: b },
              { key: 'v', label: '价值 v', min: 1, max: 30, ...(mode === 'count' && { fixed: () => '1' }) },
            ]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next })}
            create={() => ({ a: 1, b: 1, v: 2 })}
            minRows={1}
            maxRows={3}
          />
          <RangeField label="费用1 上限 A" value={a} min={2} max={6} onChange={(next) => setParams({ items: within(items, next, b), a: next, b })} />
          <RangeField label="费用2 上限 B" value={b} min={2} max={6} onChange={(next) => setParams({ items: within(items, a, next), a, b: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
