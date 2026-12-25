import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { ScorePanel } from './ScorePanel.tsx'
import { randomScores, SCORE_EXAMPLES } from './scoreParams.ts'
import { scoreTree } from './scoreTreeSolver'

/** 加分二叉樹：每段區間枚舉根，左右兩段相乘再加上根的分數。 */
export default function ScoreTreeDemo() {
  const [scores, setScores] = useState(SCORE_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => scoreTree(scores), [scores])

  return (
    <DemoConsole
      label="加分二叉树推演"
      value={scores}
      onChange={(next) => {
        setSelected(null)
        setScores(next)
      }}
      examples={SCORE_EXAMPLES}
      random={randomScores}
      panel={<ScorePanel scores={scores} selected={selected} onSelect={setSelected} onChange={setScores} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
