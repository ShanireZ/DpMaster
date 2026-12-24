import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { StonePanel } from './StonePanel.tsx'
import { randomStones, STONE_EXAMPLES } from './stoneParams.ts'
import { stoneMerge } from './stoneSolver'

/** 石子合併區間 DP 三角表演示：dp[l][r] 按區間長度遞推，高亮當前格與被選分割點的兩個子區間來源。 */
export default function StoneMergeDemo() {
  const [stones, setStones] = useState(STONE_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => stoneMerge(stones, 'min'), [stones])

  return (
    <DemoConsole
      label="石子合并推演"
      value={stones}
      onChange={(next) => {
        setSelected(null)
        setStones(next)
      }}
      examples={STONE_EXAMPLES}
      random={randomStones}
      panel={<StonePanel stones={stones} selected={selected} onSelect={setSelected} onChange={setStones} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
