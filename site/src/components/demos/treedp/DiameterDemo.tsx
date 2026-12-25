import { useMemo, useState } from 'react'
import { traceTreeChain } from '../../../algorithms/tree-dp/index.ts'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { STEP_SHARE } from '../../stage/stageTypes.ts'
import { rootedStage } from '../../stage/treeModel.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { InstrumentRail } from '../shared'
import { TreeFigure } from './TreeFigure.tsx'
import { Panel } from './TreeCanvas'
import { WeightPanel } from './WeightPanel.tsx'
import { buildTree, layoutTree, solveMaxSubtreeChain } from './treedpSolver'
import { CHAIN_EXAMPLES, randomTree } from './treeParams.ts'

/** 後序算每個點的向下最長鏈，最後把拐彎點與它的兩條最深鏈連成直徑。 */
export default function DiameterDemo() {
  const [params, setParams] = useState(CHAIN_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { parents, weights } = params
  const { tree, layout, result, path } = useMemo(() => {
    const tree = buildTree([...parents], weights)
    const result = solveMaxSubtreeChain(tree)
    return { tree, layout: layoutTree(tree), result, path: traceTreeChain(tree, result) }
  }, [parents, weights])

  // 最後多一步：所有點都結算完，才指得出直徑。
  const player = useStepPlayer(result.steps.length + 1)
  useRestart(player, result)
  const at = Math.min(player.index, result.steps.length)
  const done = at === result.steps.length
  const step = result.steps[Math.min(at, result.steps.length - 1)]
  const stage = useMemo(() => {
    const settled = new Set(step.settled)
    const best = [...tree.children[step.u]].filter((id) => result.down[id] > 0).sort((a, b) => result.down[b] - result.down[a]).slice(0, 2)
    const on = new Set(path)
    return rootedStage(tree, layout, {
      state: (id) => {
        if (done) return id === result.argThrough ? 'current' : on.has(id) ? 'chosen' : 'settled'
        if (id === step.u) return 'current'
        return best.includes(id) ? 'chosen' : tree.parent[id] === step.u ? 'source' : settled.has(id) ? 'settled' : 'idle'
      },
      lines: (id) => [`w=${weights[id]}`, ...(settled.has(id) ? [`↓${result.down[id]}`] : [])],
      edge: (parent, child) => (done
        ? { chosen: on.has(parent) && on.has(child) }
        : parent === step.u ? { flow: [child, parent], chosen: best.includes(child) } : {}),
    })
  }, [tree, layout, result, path, step, done, weights])

  const jumpTo = (id: number) => {
    setSelected(id)
    player.pause()
    player.setIndex(result.steps.findIndex(({ u }) => u === id))
  }
  return (
    <DemoConsole
      label="直径推演"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={CHAIN_EXAMPLES}
      random={() => randomTree(12)}
      panel={<WeightPanel label="每个点的权" column="点权" most={15} value={params} selected={selected} onSelect={setSelected} onChange={setParams} />}
    >
      <TreeFigure
        stage={stage}
        layout={layout}
        selected={selected}
        step={at}
        stepMs={(640 / player.speed) * STEP_SHARE}
        onPick={jumpTo}
        label="树的带权直径，后序推演"
        legend={<StageLegend current={done ? '拐弯点' : '正在结算'} source="其它孩子" chosen={done ? '直径' : '最深的两条链'} />}
        table={{
          caption: '每个点在这一步的向下链与过点链',
          head: ['节点', '点权', '向下 down', '过点最长'],
          rows: weights.map((weight, id) => [id + 1, weight, ...(step.settled.includes(id) ? [result.down[id], result.through[id]] : ['·', '·'])]),
        }}
      />
      <InstrumentRail player={player} label="直径逐帧播放" />
      {done ? (
        <p className="demo-console__result">
          直径 {path.map((id) => id + 1).join(' → ')}，在节点 {result.argThrough + 1} 拐弯，总和 {path.map((id) => weights[id]).join(' + ')} = <b className="ok">{result.diameter}</b>
        </p>
      ) : <Panel html={step.caption} />}
    </DemoConsole>
  )
}
