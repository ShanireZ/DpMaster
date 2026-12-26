import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fit } from './fit.ts'
import { mixedKnapsack, unitCount } from './mixedSolver.ts'
import type { MixItem, MixKind } from './mixedSolver.ts'

/** 表格每列都有件數；只有多重物品會用到它。 */
type Row = { kind: MixKind; w: number; v: number; m: number }

interface Params {
  items: Row[]
  cap: number
}

const KINDS: { id: MixKind; label: string }[] = [
  { id: '01', label: '01' },
  { id: 'complete', label: '完全' },
  { id: 'multiple', label: '多重' },
]

const row = (kind: MixKind, w: number, v: number, m = 3): Row => ({ kind, w, v, m })

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '一件 01、一种完全', value: { items: [row('01', 2, 3), row('complete', 3, 4)], cap: 9 } },
  { name: '三类各一种', value: { items: [row('01', 4, 9), row('complete', 3, 4), row('multiple', 2, 3, 3)], cap: 11 } },
  { name: '多重件拆包', value: { items: [row('multiple', 1, 2, 6), row('01', 5, 11)], cap: 10 } },
]

const random = (): Params => ({
  items: list(between(2, 3), () => row(KINDS[between(0, 2)].id, between(1, 4), between(1, 9), between(2, 6))),
  cap: between(7, 12),
})

const toItem = ({ kind, w, v, m }: Row): MixItem => (kind === 'multiple' ? { kind, w, v, m } : { kind, w, v })

/** 混合揹包：同一個陣列，按每種物品的件數屬性決定循環方向。 */
export default function KnapsackMixedDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const model = useMemo(() => mixedKnapsack(items.map(toItem), cap), [items, cap])
  const setItems = (next: Row[]) => setParams({ ...params, items: next })

  return (
    <DemoConsole
      label="混合背包推演"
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
            label="物品"
            unit="物品"
            choice={{
              label: '类型',
              options: KINDS,
              of: (i) => items[i].kind,
              onChange: (i, kind) => setItems(items.map((item, k) => (k === i ? { ...item, kind: kind as MixKind } : item))),
            }}
            columns={[
              { key: 'w', label: 'w', min: 1, max: cap },
              { key: 'v', label: 'v', min: 1, max: 30 },
              { key: 'm', label: '件数', min: 1, max: 6, fixed: (i) => ({ '01': '1', complete: '∞', multiple: null })[items[i].kind] },
            ]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            // 新的一列由 create 給出，類型一併帶著。
            onChange={(next) => setItems(next as Row[])}
            create={() => row('01', 2, 3)}
            minRows={1}
            maxRows={4}
          />
          <RangeField label="背包容量 W" value={cap} min={2} max={12} onChange={(next) => setParams({ items: fit(items, next), cap: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        01 件逆推，完全件正推，多重件拆分后逐包逆推，更新的是同一个 f[j]。这组物品一共要做 <b>{unitCount(items.map(toItem))}</b> 轮。
      </p>
    </DemoConsole>
  )
}
