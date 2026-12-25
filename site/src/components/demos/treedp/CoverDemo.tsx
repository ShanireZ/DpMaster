import { useMemo, useState } from 'react'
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
import { buildTree, layoutTree, solveDominatingSet } from './treedpSolver'
import { GUARD_EXAMPLES, randomTree } from './treeParams.ts'

/** 求解器用一個很大的數表示「做不到」。 */
const cost = (value: number) => (value >= 1e9 ? '∞' : String(value))

/** 每個點三種局面的最小造價，最後亮出警衛站在哪、看住了誰。 */
export default function CoverDemo() {
  const [params, setParams] = useState(GUARD_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { parents, weights } = params
  const { tree, layout, result } = useMemo(() => {
    const tree = buildTree([...parents], weights)
    return { tree, layout: layoutTree(tree), result: solveDominatingSet(tree) }
  }, [parents, weights])

  const player = useStepPlayer(result.steps.length + 1)
  useRestart(player, result)
  const at = Math.min(player.index, result.steps.length)
  const done = at === result.steps.length
  const step = result.steps[Math.min(at, result.steps.length - 1)]
  const stage = useMemo(() => {
    const settled = new Set(step.settled)
    const { guards, d0, d1, d2 } = result
    return rootedStage(tree, layout, {
      state: (id) => {
        if (done) return guards.has(id) ? 'chosen' : 'source'
        return id === step.u ? 'current' : tree.parent[id] === step.u ? 'source' : settled.has(id) ? 'settled' : 'idle'
      },
      lines: (id) => {
        if (done) return guards.has(id) ? ['警卫', `¥${weights[id]}`] : ['看住']
        return settled.has(id) ? [`放 ${cost(d0[id])}`, `孩 ${cost(d1[id])}`, `等 ${cost(d2[id])}`] : [`¥${weights[id]}`]
      },
      edge: (parent, child) => {
        if (!done) return parent === step.u ? { flow: [child, parent] } : {}
        const [a, b] = [guards.has(parent), guards.has(child)]
        return a === b ? {} : { flow: a ? [parent, child] : [child, parent], chosen: true }
      },
    })
  }, [tree, layout, result, step, done, weights])

  const guards = [...result.guards].sort((a, b) => a - b)
  return (
    <DemoConsole
      label="最小支配集推演"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={GUARD_EXAMPLES}
      random={() => randomTree(9)}
      panel={<WeightPanel label="每个点放警卫的造价" column="造价" most={20} value={params} selected={selected} onSelect={setSelected} onChange={setParams} />}
    >
      <TreeFigure
        stage={stage}
        layout={layout}
        selected={selected}
        step={at}
        stepMs={(640 / player.speed) * STEP_SHARE}
        onPick={(id) => {
          setSelected(id)
          player.pause()
          player.setIndex(result.steps.findIndex(({ u }) => u === id))
        }}
        label="树上最小支配集，三状态后序推演"
        legend={done
          ? <StageLegend current={null} source="被警卫看住" chosen="放了警卫" settled={null} />
          : <StageLegend current="正在结算" source="孩子的值" chosen={null} />}
        table={{
          caption: '每个点三种局面的最小造价',
          head: ['节点', '造价', '放警卫', '孩子看住', '等父亲'],
          rows: weights.map((weight, id) => [id + 1, weight, ...(step.settled.includes(id) ? [result.d0[id], result.d1[id], result.d2[id]].map(cost) : ['·', '·', '·'])]),
        }}
      />
      <InstrumentRail player={player} label="支配集逐帧播放" />
      {done ? (
        <p className="demo-console__result">
          根不能等父亲：min({cost(result.d0[0])}, {cost(result.d1[0])}) = <b className="ok">{result.ans}</b>。警卫放在节点 {guards.map((id) => id + 1).join('、')}，造价 {guards.map((id) => weights[id]).join(' + ')} = {result.ans}
        </p>
      ) : <Panel html={step.caption} />}
    </DemoConsole>
  )
}
