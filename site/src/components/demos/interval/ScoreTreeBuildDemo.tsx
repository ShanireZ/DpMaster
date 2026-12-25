import { useMemo, useState } from 'react'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { scoreStage } from '../../stage/treeModel.ts'
import { solveScoreTree } from '../../../algorithms/score-tree/index.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { ScorePanel } from './ScorePanel.tsx'
import { randomScores, SCORE_EXAMPLES } from './scoreParams.ts'
import { layoutScoreTree } from './scoreTreeSolver'

const loadTree = () => import('../../stage/scenes/tree.ts')

/** 用記下的根還原整棵樹；點一個節點，它的子樹和下方中序裡的那一段一起亮。 */
export default function ScoreTreeBuildDemo() {
  const [scores, setScores] = useState(SCORE_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const result = useMemo(() => solveScoreTree(scores), [scores])
  const { nodes, maxDepth } = useMemo(() => layoutScoreTree(result), [result])
  const whole = result.root[0][scores.length - 1]
  const at = selected !== null && selected < scores.length ? selected : whole
  const props = useMemo(
    () => ({ tree: scoreStage(nodes, maxDepth, at), levels: maxDepth, selected: at, step: 0, stepMs: 560 }),
    [nodes, maxDepth, at],
  )
  const picked = nodes.find(({ id }) => id === at + 1)!

  return (
    <DemoConsole
      label="最优二叉树推演"
      value={scores}
      onChange={(next) => {
        setSelected(null)
        setScores(next)
      }}
      examples={SCORE_EXAMPLES}
      random={randomScores}
      panel={<ScorePanel scores={scores} selected={selected} onSelect={setSelected} onChange={setScores} />}
    >
      <StageFigure
        load={loadTree}
        props={props}
        onPick={setSelected}
        height={Math.min(560, 270 + maxDepth * 90)}
        table={{
          caption: '每个节点的子树',
          head: ['节点', '分数', '中序区间', '子树加分', '左孩子', '右孩子'],
          rows: nodes.toSorted((a, b) => a.id - b.id).map((node) => [node.id, node.score, `[${node.lo}, ${node.hi}]`, node.subScore, node.left?.id ?? '—', node.right?.id ?? '—']),
        }}
        flat={(
          <div className="track-flat">
            <div className="track-flat__row">
              <span>中序</span>
              <div>
                {scores.map((_, i) => (
                  <i key={i} data-tone={i + 1 >= picked.lo && i + 1 <= picked.hi ? 'chosen' : 'plain'} style={{ width: `${100 / scores.length}%` }}>{i + 1}</i>
                ))}
              </div>
            </div>
          </div>
        )}
      />
      <p className="demo-console__result">
        节点 {picked.id} 的子树正好是中序区间 <b className="ok">[{picked.lo}, {picked.hi}]</b>，加分 <b className="ok">{picked.subScore}</b>。
        整棵树最大加分 {result.ans}，前序遍历 {result.preorder.join(' ')}。
      </p>
    </DemoConsole>
  )
}
