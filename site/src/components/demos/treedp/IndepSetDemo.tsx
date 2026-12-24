import { useMemo, useState } from 'react'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { NumberTable } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { ShapeField } from '../console/ShapeField.tsx'
import type { TreeShape } from '../console/ShapeField.tsx'
import { InstrumentRail } from '../shared'
import { STEP_SHARE } from '../../stage/stageTypes.ts'
import { indepStage } from '../../stage/treeModel.ts'
import { buildTree, layoutTree, solveIndepSet } from './treedpSolver'
import { TreeCanvas, Panel, type NodePaint } from './TreeCanvas'
import './treedp-demo.css'

interface Params {
  parents: readonly number[]
  weights: number[]
}

const SHAPES: TreeShape[] = [
  { id: 'company', label: '公司', parents: [-1, 0, 0, 0, 1, 1] },
  { id: 'chain', label: '一条链', parents: [-1, 0, 1, 2, 3, 4] },
  { id: 'star', label: '一人管所有人', parents: [-1, 0, 0, 0, 0, 0] },
]
const [COMPANY, CHAIN, STAR] = SHAPES.map((shape) => shape.parents)

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '公司聚会', value: { parents: COMPANY, weights: [3, 6, 2, 5, 4, 7] } },
  { name: '董事长特别想来', value: { parents: COMPANY, weights: [20, 6, 2, 5, 4, 7] } },
  { name: '隔一个取会输', value: { parents: CHAIN, weights: [9, 2, 1, 8, 3, 4] } },
  { name: '一个顶五个', value: { parents: STAR, weights: [12, 2, 3, 2, 3, 1] } },
]

const LABELS = ['董事长', '经理A', '经理B', '主管', '员工X', '员工Y']
const NAMES = LABELS.map((label, i) => `${i + 1} ${label}`)

const loadTree = () => import('../../stage/scenes/tree.ts')

export default function IndepSetDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { parents, weights: w } = params

  const tree = useMemo(() => buildTree([...parents], w), [parents, w])
  const layout = useMemo(() => layoutTree(tree), [tree])
  const res = useMemo(() => solveIndepSet(tree), [tree])

  const p = useStepPlayer(res.steps.length)
  useRestart(p, res)
  const at = Math.min(p.index, res.steps.length - 1)
  const step = res.steps[at]
  const stage = useMemo(() => indepStage(tree, w, layout, res, at), [tree, w, layout, res, at])
  const stepMs = (640 / p.speed) * STEP_SHARE
  const sceneProps = useMemo(
    () => ({ tree: stage, levels: layout.maxDepth, selected, step: at, stepMs }),
    [stage, layout, selected, at, stepMs],
  )
  const jumpTo = (id: number) => {
    setSelected(id)
    const target = res.steps.findIndex((candidate) => candidate.u === id)
    if (target < 0) return
    p.pause()
    p.setIndex(target)
  }
  const isLastFrame = p.index >= res.steps.length - 1

  // 已確定 dp 的節點（截至當前影格）
  const settledSet = useMemo(() => new Set(step.settled), [step])
  const justDone = step.u

  const paintNode = (id: number): NodePaint => {
    const settled = settledSet.has(id)
    const inChosen = isLastFrame && res.chosen.has(id)
    const isCurrent = id === justDone && !isLastFrame
    let fill = 'var(--surface-3)'
    let stroke = 'var(--border-strong)'
    let textColor = 'var(--text-1)'
    if (inChosen) {
      fill = 'color-mix(in srgb, var(--viz-chosen) 26%, var(--surface-3))'
      stroke = 'var(--viz-chosen)'
    } else if (isCurrent) {
      fill = 'var(--grad-accent)'
      stroke = 'var(--accent-2)'
      textColor = 'var(--text-on-accent)'
    } else if (settled) {
      fill = 'color-mix(in srgb, var(--accent-1) 12%, var(--surface-3))'
      stroke = 'var(--accent-2)'
    }
    const sub = settled
      ? [`0:${res.dp0[id]}`, `1:${res.dp1[id]}`]
      : [`w=${w[id]}`]
    return { fill, stroke, strokeWidth: isCurrent ? 2.6 : settled ? 2 : 1.6, textColor, sub, dim: !settled && !isCurrent }
  }

  return (
    <DemoConsole
      label="最大权独立集推演"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={EXAMPLES}
      random={() => ({ parents: SHAPES[between(0, SHAPES.length - 1)].parents, weights: list(LABELS.length, () => between(1, 12)) })}
      panel={(
        <>
          <ShapeField
            shapes={SHAPES}
            value={SHAPES.find((shape) => shape.parents.join() === parents.join())?.id ?? null}
            onChange={(shape) => setParams({ parents: shape.parents, weights: w })}
          />
          <NumberTable
            label="每个人的欢乐值"
            unit="员工"
            names={NAMES}
            columns={[{ key: 'w', label: '欢乐值', min: 1, max: 20 }]}
            rows={w.map((weight) => ({ w: weight }))}
            selected={selected}
            onSelect={setSelected}
            onChange={(rows) => setParams({ parents, weights: rows.map((row) => row.w) })}
          />
        </>
      )}
    >
      <StageFigure
        load={loadTree}
        props={sceneProps}
        onPick={jumpTo}
        legend={<StageLegend current="正在结算" source="孩子的值" chosen="入选" />}
        height={Math.min(560, 170 + layout.maxDepth * 100)}
        flat={(
          <div className="td__stage">
            <TreeCanvas
              layout={layout}
              paintNode={paintNode}
              ariaLabel="公司树上的最大权独立集后序动画"
            />
          </div>
        )}
        table={{
          caption: '每个节点在这一步的状态',
          head: ['节点', '欢乐值 w', 'dp[u][0]', 'dp[u][1]', '入选'],
          rows: w.map((weight, id) => [
            NAMES[id],
            weight,
            settledSet.has(id) ? res.dp0[id] : '·',
            settledSet.has(id) ? res.dp1[id] : '·',
            isLastFrame ? (res.chosen.has(id) ? '是' : '否') : '·',
          ]),
        }}
      />

      <InstrumentRail player={p} label="树形 DP 逐帧播放" />

      <Panel html={step.caption} />

      {isLastFrame && (
        <div className="td__readout">
          最优独立集选中了{' '}
          <b>
            {[...res.chosen]
              .sort((a, b) => a - b)
              .map((i) => `${i + 1}号(${LABELS[i]})`)
              .join('、')}
          </b>
          ，欢乐值合计 <b className="ans">{res.ans}</b>。注意<strong>没有任何一对直接上下级同时入选</strong>——这正是独立集约束。
        </div>
      )}
    </DemoConsole>
  )
}
