import { useMemo, useState } from 'react'
import { TrackFigure } from '../../stage/TrackFigure.tsx'
import type { Track } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { binarySplit } from './multipleSolver.ts'

interface Params {
  m: number
  /** 選了哪幾包（包的編號，由小到大）。 */
  picked: number[]
}

const sizes = (m: number) => binarySplit([{ w: 1, v: 1, m }]).map((pack) => pack.cnt)
const total = (m: number, picked: readonly number[]) => sizes(m).reduce((sum, size, i) => sum + (picked.includes(i) ? size : 0), 0)

/** 湊出 want 件該選哪幾包：2 的冪湊得到就用二進位，湊不到就先拿餘數包。 */
function pick(m: number, want: number): number[] {
  const packs = sizes(m)
  const powers = packs.filter((size, i) => size === 2 ** i)
  const out: number[] = []
  let left = want
  if (left > 2 ** powers.length - 1) {
    out.push(packs.length - 1)
    left -= packs.at(-1)!
  }
  powers.forEach((size, i) => { if (left & size) out.push(i) })
  return out.toSorted((a, b) => a - b)
}

const example = (name: string, m: number, want: number): ConsoleExample<Params> => ({ name, value: { m, picked: pick(m, want) } })
const EXAMPLES = [
  example('13 件凑出 9', 13, 9),
  example('15 件刚好是 2 的幂', 15, 10),
  example('余数包不可少', 20, 20),
  example('最少的两包', 3, 2),
]

const random = (): Params => {
  const m = between(5, 20)
  return { m, picked: pick(m, between(1, m)) }
}

/** 二進位拆包：點包選進選出，看任何件數都湊得出來。 */
export default function MultipleSplitDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const { m, picked } = params
  const packs = sizes(m)
  const want = total(m, picked)

  const rows = useMemo((): Track[] => {
    const parts = sizes(m)
    const used = total(m, picked)
    return [
      { key: 'single', label: `${m}`, length: m, pieces: Array.from({ length: m }, () => ({ id: null, w: 1, text: '1' })) },
      { key: 'packs', label: `${parts.length}包`, length: m, pieces: parts.map((size, id) => ({ id, w: size, text: `${size}` })) },
      {
        key: 'want',
        label: `=${used}`,
        length: m,
        pieces: [
          ...picked.map((id) => ({ id, w: parts[id], text: `${parts[id]}`, tone: 'chosen' as const })),
          ...(used < m ? [{ id: null, w: m - used, text: '', tone: 'ghost' as const }] : []),
        ],
      },
    ]
  }, [m, picked])

  const toggle = (id: number) =>
    setParams({ m, picked: picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id].toSorted((a, b) => a - b) })

  return (
    <DemoConsole
      label="二进制拆分推演"
      value={params}
      onChange={setParams}
      examples={EXAMPLES}
      random={random}
      panel={(
        <>
          <RangeField label="件数上限 m" value={m} min={1} max={20} onChange={(next) => setParams({ m: next, picked: pick(next, Math.min(want, next)) })} />
          <RangeField label="要凑出的件数" value={want} min={0} max={m} onChange={(next) => setParams({ m, picked: pick(m, next) })} />
          <fieldset className="demo-field">
            <legend>选哪几包</legend>
            <div className="demo-chips">
              {packs.map((size, id) => (
                <button key={id} type="button" aria-pressed={picked.includes(id)} onClick={() => toggle(id)}>{size} 件</button>
              ))}
            </div>
          </fieldset>
        </>
      )}
    >
      <TrackFigure
        rows={rows}
        onPick={toggle}
        table={{
          caption: `${m} 件拆成 ${packs.length} 包，凑出 ${want} 件`,
          head: ['包', '件数', '选了吗'],
          rows: packs.map((size, id) => [id + 1, size, picked.includes(id) ? '选' : '不选']),
        }}
      />
      <p className="demo-console__result">
        {picked.length > 0
          ? <>{m} = <b>{packs.join(' + ')}</b>。选 <b className="ok">{picked.map((id) => packs[id]).join(' + ')}</b>，凑出 <b className="ok">{want}</b> 件。</>
          : <>{m} = <b>{packs.join(' + ')}</b>。一包都不选，就是 0 件。</>}
        {' '}
        <span>0 到 {m} 的每个件数都凑得出，要处理的物品从 <b>{m}</b> 个变成 <b className="ok">{packs.length}</b> 个。</span>
      </p>
    </DemoConsole>
  )
}
