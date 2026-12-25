import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fit } from './fit.ts'
import { multipleKnapsack, packCounts } from './multipleSolver.ts'
import type { MultiItem } from './multipleSolver.ts'

interface Params {
  items: MultiItem[]
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '两种物品', value: { items: [{ w: 2, v: 3, m: 3 }, { w: 3, v: 5, m: 2 }], cap: 10 } },
  { name: '件数不够装满', value: { items: [{ w: 2, v: 6, m: 2 }, { w: 3, v: 4, m: 1 }], cap: 12 } },
  { name: '六件拆成三包', value: { items: [{ w: 1, v: 2, m: 6 }, { w: 4, v: 9, m: 1 }], cap: 9 } },
]

const random = (): Params => ({
  items: list(between(2, 3), () => ({ w: between(1, 4), v: between(1, 9), m: between(1, 6) })),
  cap: between(7, 12),
})

/** 多重揹包：每種物品先拆成二進位的包，再當成 01 物品倒推。 */
export default function KnapsackMultipleDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const model = useMemo(() => multipleKnapsack(items, cap), [items, cap])
  const { naive, binary } = packCounts(items)

  return (
    <DemoConsole
      label="多重背包推演"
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
            label="物品（各有件数上限）"
            unit="物品"
            columns={[
              { key: 'w', label: '重量 w', min: 1, max: cap },
              { key: 'v', label: '价值 v', min: 1, max: 30 },
              { key: 'm', label: '件数 m', min: 1, max: 6 },
            ]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next })}
            create={() => ({ w: 2, v: 3, m: 3 })}
            minRows={1}
            maxRows={4}
          />
          <RangeField label="背包容量 W" value={cap} min={2} max={12} onChange={(next) => setParams({ items: fit(items, next), cap: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        一件一件摊开要做 <b>{naive}</b> 轮 01 转移；拆成二进制的包只要 <b className="ok">{binary}</b> 轮，答案不变。
      </p>
    </DemoConsole>
  )
}
