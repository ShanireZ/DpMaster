import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react'
import { StagePair } from '../../stage/StageTable.tsx'
import { solveStoneMerge } from '../../../algorithms/stone-merge/index.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { StonePanel } from './StonePanel.tsx'
import { randomStones, STONE_EXAMPLES } from './stoneParams.ts'
import { stoneMerge } from './stoneSolver'

/** 同一排石子：最小與最大合併代價共用一條播放軌——點明「一題雙問」。 */
export default function StoneMinMaxDemo() {
  const [stones, setStones] = useState(STONE_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const [least, most] = useMemo(() => [stoneMerge(stones, 'min'), stoneMerge(stones, 'max')], [stones])
  const [low, high] = useMemo(
    () => [solveStoneMerge(stones, 'min').cost, solveStoneMerge(stones, 'max').cost],
    [stones],
  )

  return (
    <DemoConsole
      label="最小与最大合并代价对照"
      value={stones}
      onChange={(next) => {
        setSelected(null)
        setStones(next)
      }}
      examples={STONE_EXAMPLES}
      random={randomStones}
      panel={<StonePanel stones={stones} selected={selected} onSelect={setSelected} onChange={setStones} />}
    >
      <StagePair
        sides={[
          { title: <><ArrowDownWideNarrow size={16} aria-hidden="true" /> 最小代价</>, model: least },
          { title: <><ArrowUpWideNarrow size={16} aria-hidden="true" /> 最大代价</>, model: most },
        ]}
        selected={selected}
        onSelect={setSelected}
      />
      <p className="demo-console__result">
        <b className="ok">dp[0][{stones.length - 1}]</b> 最小 <b className="ok">{low}</b>，最大 <b className="you">{high}</b>：
        同一组石子、同一套转移，只把 opt 从 min 换成 max，就差 <b>{high - low}</b>。
      </p>
    </DemoConsole>
  )
}
