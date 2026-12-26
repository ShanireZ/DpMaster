import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fit } from './fit.ts'
import { countKnapsack } from './variantSolver.ts'
import type { CountItem } from './variantSolver.ts'

interface Params {
  items: CountItem[]
  cap: number
}

const weights = (...all: number[]) => all.map((w) => ({ w }))

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '凑出 5 有两种', value: { items: weights(2, 3, 5), cap: 5 } },
  { name: '同样重算不同件', value: { items: weights(1, 1, 2, 2), cap: 3 } },
  { name: '方案很多', value: { items: weights(1, 2, 3, 4, 5), cap: 7 } },
  { name: '一种都凑不出', value: { items: weights(4, 6), cap: 5 } },
]

const random = (): Params => ({ items: list(between(3, 5), () => ({ w: between(1, 5) })), cap: between(5, 10) })

/** 計數揹包：把 max 換成累加，每一種方案一道量槽。 */
export default function KnapsackVariantDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const model = useMemo(() => countKnapsack(items, cap), [items, cap])
  const answer = model.frames.at(-1)!.values[0][cap] ?? 0

  return (
    <DemoConsole
      label="方案计数推演"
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
            label="物品（每件至多一次）"
            unit="物品"
            columns={[{ key: 'w', label: '重量 w', min: 1, max: cap }]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next })}
            create={() => ({ w: 2 })}
            minRows={1}
            maxRows={5}
          />
          <RangeField label="恰好装满 W" value={cap} min={2} max={12} onChange={(next) => setParams({ items: fit(items, next), cap: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        {answer === 0
          ? <><b className="ok">f[{cap}] = 0</b>，这些重量怎么选都凑不出 {cap}。</>
          : <><b className="ok">f[{cap}] = {answer}</b>，恰好装满 {cap} 的方案有 {answer} 种，旁边每一道量槽是一种。</>}
      </p>
    </DemoConsole>
  )
}
