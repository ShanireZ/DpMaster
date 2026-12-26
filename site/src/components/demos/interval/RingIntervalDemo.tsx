import { useMemo, useState } from 'react'
import { solveRingInterval } from '../../../algorithms/ring-interval/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { RingPanel } from './RingPanel.tsx'
import { RING_EXAMPLES, randomRing } from './ringParams.ts'
import { ringMerge } from './ringSolver'

/** 斷環為鏈：環抄兩遍成 2n 長鏈，照樣填三角表，最後在 n 個整圈窗口裡取最省。 */
export default function RingIntervalDemo() {
  const [stones, setStones] = useState(RING_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => ringMerge(stones, 'min'), [stones])
  const { cost, start, windows } = useMemo(() => solveRingInterval(stones), [stones])

  return (
    <DemoConsole
      label="环形石子合并推演"
      value={stones}
      onChange={(next) => {
        setSelected(null)
        setStones(next)
      }}
      examples={RING_EXAMPLES}
      random={randomRing}
      panel={<RingPanel label="环上的石子，首尾相邻" stones={stones} selected={selected} onSelect={setSelected} onChange={setStones} />}
    >
      <StageTable model={model} selected={selected} onSelect={(pile) => setSelected(pile % stones.length)} />
      <p className="demo-console__result">
        从第 {start + 1} 堆起绕一圈最省，代价 <b className="ok">{cost}</b>；如果只当成一排来算，代价是 <b className={windows[0] > cost ? 'bad' : 'ok'}>{windows[0]}</b>。
      </p>
    </DemoConsole>
  )
}
