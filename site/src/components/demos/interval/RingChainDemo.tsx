import { useMemo, useState } from 'react'
import { solveRingInterval } from '../../../algorithms/ring-interval/index.ts'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between } from '../console/random.ts'
import { RingPanel } from './RingPanel.tsx'
import { randomRing } from './ringParams.ts'

interface Params {
  stones: number[]
  /** 從這一堆前面剪開，它就是窗口的起點。 */
  cut: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '从最省的地方剪开', value: { stones: [3, 9, 3, 4], cut: 1 } },
  { name: '从头剪开，不够省', value: { stones: [3, 9, 3, 4], cut: 0 } },
  { name: '剪在两个大堆之间', value: { stones: [2, 15, 14, 3], cut: 2 } },
]

const loadRing = () => import('../../stage/scenes/ring.ts')

/** 選一堆當起點：環從那裡剪開，長鏈上的窗口跟著平移，罩住的永遠是同一圈。 */
export default function RingChainDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const { stones, cut } = params
  const n = stones.length
  const { windows, cost } = useMemo(() => solveRingInterval(stones), [stones])
  const start = (pile: number | null) => {
    if (pile !== null) setParams({ stones, cut: pile % n })
  }

  return (
    <DemoConsole
      label="断环为链推演"
      value={params}
      onChange={setParams}
      examples={EXAMPLES}
      random={() => {
        const next = randomRing()
        return { stones: next, cut: between(0, next.length - 1) }
      }}
      panel={(
        <RingPanel
          label="选一堆当起点"
          stones={stones}
          selected={cut}
          onSelect={start}
          onChange={(next) => setParams({ stones: next, cut: Math.min(cut, next.length - 1) })}
        />
      )}
    >
      <StageFigure
        load={loadRing}
        props={params}
        onPick={start}
        height={420}
        table={{
          caption: '每个起点的窗口与代价',
          head: ['起点', '窗口', '石子', '最小代价'],
          rows: windows.map((value, i) => [i + 1, `[${i + 1}, ${i + n}]`, stones.map((_, k) => stones[(i + k) % n]).join(' '), value]),
        }}
        flat={(
          <div className="track-flat">
            <div className="track-flat__row">
              <span>a2</span>
              <div>
                {[...stones, ...stones].map((value, i) => (
                  <i key={i} data-tone={i >= cut && i < cut + n ? 'chosen' : 'plain'} style={{ width: `${50 / n}%` }}>{value}</i>
                ))}
              </div>
            </div>
          </div>
        )}
      />
      <p className="demo-console__result">
        {windows[cut] === cost
          ? <>窗口 [{cut + 1}, {cut + n}] 的最小代价是 <b className="ok">{cost}</b>，没有别的窗口比它更省。</>
          : <>窗口 [{cut + 1}, {cut + n}] 的最小代价是 <b className="bad">{windows[cut]}</b>，而最省的窗口只要 <b className="ok">{cost}</b>。</>}
      </p>
    </DemoConsole>
  )
}
