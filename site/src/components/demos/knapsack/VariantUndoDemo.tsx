import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { Field, NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fit } from './fit.ts'
import { undoKnapsack } from './variantUndoSolver.ts'
import type { UndoItem } from './variantUndoSolver.ts'

interface Params {
  items: UndoItem[]
  cap: number
  /** 要退掉哪一件（0-based）。 */
  victim: number
}

const weights = (...all: number[]) => all.map((w) => ({ w }))

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '去掉第 3 件', value: { items: weights(2, 3, 5), cap: 5, victim: 2 } },
  { name: '去掉就凑不出', value: { items: weights(1, 4, 6), cap: 5, victim: 1 } },
  { name: '去掉也没影响', value: { items: weights(2, 3, 4), cap: 5, victim: 2 } },
]

const random = (): Params => {
  const items = list(between(3, 5), () => ({ w: between(1, 5) }))
  return { items, cap: between(5, 10), victim: between(0, items.length - 1) }
}

/** 可撤銷的計數：全集的表減去「用到第 k 件」的方案，不必重算。 */
export default function VariantUndoDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap, victim } = params
  const model = useMemo(() => undoKnapsack(items, cap, victim), [items, cap, victim])
  const [f, g] = model.frames.at(-1)!.values.map((row) => row[cap] ?? 0)

  return (
    <DemoConsole
      label="去掉一件物品推演"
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
            label="全部物品"
            unit="物品"
            columns={[{ key: 'w', label: '重量 w', min: 1, max: cap }]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next, victim: Math.min(victim, next.length - 1) })}
            create={() => ({ w: 2 })}
            minRows={1}
            maxRows={5}
          />
          <Field label="去掉哪一件">
            <div className="demo-chips">
              {items.map(({ w }, i) => (
                <button key={i} type="button" aria-pressed={i === victim} onClick={() => setParams({ ...params, victim: i })}>
                  第 {i + 1} 件 · w={w}
                </button>
              ))}
            </div>
          </Field>
          <RangeField label="恰好装满 W" value={cap} min={2} max={12} onChange={(next) => setParams({ ...params, items: fit(items, next), cap: next })} />
        </>
      )}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        {f > g
          ? <>全部物品 <b>f[{cap}] = {f}</b>；没有第 {victim + 1} 件时 <b className="ok">g[{cap}] = {g}</b>，去掉了用到它的 <b className="bad">{f - g}</b> 种方案。</>
          : <>全部物品 <b>f[{cap}] = {f}</b>；没有第 {victim + 1} 件时 <b className="ok">g[{cap}] = {g}</b>。恰好装满 {cap} 的方案都没有用到它，所以前后一样。</>}
      </p>
    </DemoConsole>
  )
}
