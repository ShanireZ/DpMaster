import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { knapsack1D, knapsack2D } from './solvers'
import type { Item } from './solvers'

interface Params {
  items: Item[]
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '三件物品', value: { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }], cap: 8 } },
  { name: '贪心会输', value: { items: [{ w: 3, v: 5 }, { w: 2, v: 3 }, { w: 2, v: 3 }], cap: 4 } },
  { name: '刚好装满', value: { items: [{ w: 1, v: 1 }, { w: 3, v: 4 }, { w: 4, v: 5 }, { w: 5, v: 7 }], cap: 7 } },
  { name: '全都装不下', value: { items: [{ w: 9, v: 9 }, { w: 10, v: 12 }], cap: 8 } },
]

const MODES = [
  { id: '2D', label: '二维' },
  { id: 'reverse', label: '一维逆推' },
  { id: 'forward', label: '一维正推（错）', danger: true },
]

const COLUMNS = [
  { key: 'w', label: '重量 w', min: 1, max: 60 },
  { key: 'v', label: '价值 v', min: 1, max: 999 },
] as const

const random = (): Params => ({
  items: list(between(3, 5), () => ({ w: between(1, 6), v: between(1, 12) })),
  cap: between(6, 12),
})

export default function ZeroOneDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [mode, setMode] = useState('2D')
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const model = useMemo(
    () => (mode === '2D' ? knapsack2D(items, cap) : knapsack1D(items, cap, mode === 'forward' ? 'forward' : 'reverse')),
    [items, cap, mode],
  )

  return (
    <DemoConsole
      label="01 背包推演"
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
