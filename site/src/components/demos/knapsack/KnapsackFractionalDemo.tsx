import { useMemo, useState } from 'react'
import { solveZeroOneKnapsack } from '../../../algorithms/knapsack/index.ts'
import { TrackFigure } from '../../stage/TrackFigure.tsx'
import type { Track, TrackPiece } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { fit } from './fit.ts'
import { knapsack2D } from './solvers.ts'
import type { Item } from './solvers.ts'

interface Params {
  items: Item[]
  cap: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '最后一件切开', value: { items: [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }], cap: 8 } },
  { name: '整取差很多', value: { items: [{ w: 3, v: 9 }, { w: 5, v: 14 }, { w: 4, v: 8 }], cap: 7 } },
  { name: '刚好不用切', value: { items: [{ w: 2, v: 6 }, { w: 3, v: 6 }, { w: 5, v: 5 }], cap: 5 } },
]

const random = (): Params => ({
  items: list(between(3, 4), () => ({ w: between(1, 6), v: between(1, 15) })),
  cap: between(5, 12),
})

const tidy = (value: number) => String(Math.round(value * 100) / 100)

/** 依單位價值由高到低裝；最後一件只裝得下一部分。 */
function greedy(items: readonly Item[], cap: number) {
  let left = cap
  return items
    .map((item, id) => ({ ...item, id }))
    .toSorted((a, b) => b.v / b.w - a.v / a.w)
    .map((item) => {
      const units = Math.min(left, item.w)
      left -= units
      return { ...item, units, value: (item.v / item.w) * units }
    })
}

/** 裝不滿的部分留一段淺槽，看得見浪費了多少。 */
const padded = (pieces: TrackPiece[], cap: number): TrackPiece[] => {
  const left = cap - pieces.reduce((sum, piece) => sum + piece.w, 0)
  return left > 0 ? [...pieces, { id: null, w: left, text: `空${left}`, tone: 'ghost' }] : pieces
}

/** 可切分的揹包：同一份容量，切開裝與整件裝各一道量槽。 */
export default function KnapsackFractionalDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { items, cap } = params
  const fills = useMemo(() => greedy(items, cap), [items, cap])
  const cut = fills.reduce((sum, fill) => sum + fill.value, 0)
  const whole = solveZeroOneKnapsack(items, cap).value

  const rows = useMemo((): Track[] => {
    const prop = knapsack2D(items, cap).frames.at(-1)!.prop
    const taken = prop?.kind === 'pack' ? prop.taken : []
    return [
      {
        key: 'cut',
        label: '可切',
        length: cap,
        pieces: padded(fills.filter(({ units }) => units > 0).map(({ id, w, units }) => ({
          id, w: units, text: units === w ? `${w}` : `${units}/${w}`, ...(units < w && { tone: 'current' as const }),
        })), cap),
      },
      { key: 'whole', label: '整取', length: cap, pieces: padded(taken.map((id) => ({ id, w: items[id].w, text: `${items[id].w}` })), cap) },
    ]
  }, [fills, items, cap])

  return (
    <DemoConsole
      label="可切分背包推演"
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
            columns={[
              { key: 'w', label: '重量 w', min: 1, max: cap },
              { key: 'v', label: '价值 v', min: 1, max: 30 },
            ]}
            rows={items}
            selected={selected}
            onSelect={setSelected}
            onChange={(next) => setParams({ ...params, items: next })}
            create={() => ({ w: 3, v: 4 })}
            minRows={1}
            maxRows={5}
          />
          <RangeField label="背包容量 C" value={cap} min={2} max={16} onChange={(next) => setParams({ items: fit(items, next), cap: next })} />
        </>
      )}
    >
      <TrackFigure
        rows={rows}
        selected={selected}
        onPick={setSelected}
        legend="按 v/w 从高到低装"
        table={{
          caption: '按单位价值从高到低装',
          head: ['物品', 'v/w', '装了多少', '得到价值'],
          rows: fills.map(({ id, w, v, units, value }) => [id + 1, tidy(v / w), `${units}/${w}`, tidy(value)]),
        }}
      />
      <p className="demo-console__result">
        {cut - whole > 1e-9
          ? <>能切开时贪心得 <b className="ok">{tidy(cut)}</b>，只能整件取时最多 <b>{whole}</b>，切开多得 <b className="ok">{tidy(cut - whole)}</b>。</>
          : <>能切开时贪心得 <b className="ok">{tidy(cut)}</b>，只能整件取时最多也是 <b>{whole}</b>，这组数据两者相等。</>}
      </p>
    </DemoConsole>
  )
}
