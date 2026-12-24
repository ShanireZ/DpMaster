import { useMemo, useState } from 'react'
import { M } from '../../ui/Math'
import { SafeCaption } from '../../dp-engine/SafeCaption'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { STEP_SHARE } from '../../stage/stageTypes.ts'
import { rerootStage } from '../../stage/treeModel.ts'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { Field } from '../console/fields.tsx'
import { ShapeField } from '../console/ShapeField.tsx'
import type { TreeShape } from '../console/ShapeField.tsx'
import { InstrumentRail } from '../shared'
import { buildTree, layoutTree, rerootDistSum, rerootFrames, bruteDistSum } from './rerootSolver'
import type { Edge } from './rerootSolver'
import { TreeCanvas } from './TreeCanvas'
import type { NodeStyle, EdgeStyle } from './TreeCanvas'
import './reroot-demo.css'

// 故意選形狀不同的小樹，讓「換根係數」的正負對比明顯。
const SHAPES: TreeShape[] = [
  { id: 'bushy', label: '分叉树', parents: [-1, 0, 0, 1, 1, 2, 2] },
  { id: 'chain', label: '一条链', parents: [-1, 0, 1, 2, 3, 4] },
  { id: 'star', label: '星形', parents: [-1, 0, 0, 0, 0, 0] },
  { id: 'broom', label: '扫帚', parents: [-1, 0, 1, 2, 2, 2] },
]

const RESTORE = [{ name: SHAPES[0].label, value: SHAPES[0].id }]

const loadTree = () => import('../../stage/scenes/tree.ts')

export default function RerootTwoPassDemo() {
  const [shapeId, setShapeId] = useState(SHAPES[0].id)
  const [selected, setSelected] = useState<number | null>(null)
  const spec = useMemo(() => {
    const { parents } = SHAPES.find((shape) => shape.id === shapeId)!
    return { n: parents.length, edges: parents.flatMap((u, v): Edge[] => (u < 0 ? [] : [{ u, v }])) }
  }, [shapeId])
  const choose = (id: string) => {
    setSelected(null)
    setShapeId(id)
  }

  const { nodes, maxDepth, res, frames, brute, stages, levels } = useMemo(() => {
    const tree = buildTree(spec.n, spec.edges, 0)
    const { nodes, maxDepth } = layoutTree(tree)
    const res = rerootDistSum(tree, 'unweighted')
    const frames = rerootFrames(tree, res)
    const brute = bruteDistSum(tree, 'unweighted')
    const stages = frames.map((frame) => rerootStage(spec.n, spec.edges, tree, res, frame))
    const levels = Math.max(...stages.map((stage) => stage.maxDepth))
    return { nodes, maxDepth, res, frames, brute, stages, levels }
  }, [spec])

  const player = useStepPlayer(frames.length)
  useRestart(player, spec)
  const step = Math.min(player.index, frames.length - 1)
  const f = frames[step]
  const stage = stages[step]
  const stepMs = (640 / player.speed) * STEP_SHARE
  const sceneProps = useMemo(() => ({ tree: stage, levels, selected, step, stepMs }), [stage, levels, selected, step, stepMs])

  // 點節點：跳到它在目前這一遍被結算的那一步。
  const jumpTo = (id: number) => {
    setSelected(id)
    const pass = f.phase === 'pass2' || f.phase === 'done' ? 'pass2' : 'pass1'
    const target = frames.findIndex((frame) => frame.phase === pass && frame.active === id)
    if (target < 0) return
    player.pause()
    player.setIndex(target)
  }

  const nodeStyle = (id: number): NodeStyle => {
    const isActive = f.active === id
    const isRoot = f.rootHighlight === id
    const szOn = f.szKnown[id]
    const distOn = f.distKnown[id]
    if (isActive) {
      return {
        fill: 'var(--grad-accent)',
        stroke: 'var(--accent-1)',
        strokeWidth: 3,
        textFill: 'var(--text-on-accent)',
        r: 23,
      }
    }
    if (f.phase === 'pass1' || f.phase === 'pass1done') {
      // 第一遍：已算 sz 的點用青色（source）描邊
      return szOn
        ? {
            fill: 'color-mix(in srgb, var(--viz-source) 16%, var(--surface-3))',
            stroke: 'var(--viz-source)',
            strokeWidth: 2,
            textFill: 'var(--text-1)',
          }
        : { fill: 'var(--surface-3)', stroke: 'var(--border-strong)', strokeWidth: 1.5, textFill: 'var(--text-2)' }
    }
    // 第二遍 / done：已算 dist 的點用綠色（chosen）描邊；當前根另有高亮
    if (isRoot) {
      return {
        fill: 'color-mix(in srgb, var(--accent-1) 22%, var(--surface-3))',
        stroke: 'var(--accent-1)',
        strokeWidth: 2.5,
        textFill: 'var(--text-1)',
      }
    }
    return distOn
      ? {
          fill: 'color-mix(in srgb, var(--viz-chosen) 15%, var(--surface-3))',
          stroke: 'var(--viz-chosen)',
          strokeWidth: 2,
          textFill: 'var(--text-1)',
        }
      : { fill: 'var(--surface-3)', stroke: 'var(--border-strong)', strokeWidth: 1.5, textFill: 'var(--text-2)' }
  }

  const edgeStyle = (child: number, parent: number): EdgeStyle => {
    // pass2 當前換根的那條邊高亮
    if (f.phase === 'pass2' && f.active === child && f.fromParent === parent) {
      return { stroke: 'var(--accent-1)', strokeWidth: 3.5 }
    }
    return { stroke: 'var(--border-strong)', strokeWidth: 1.8 }
  }

  // 節點副標籤：pass1 顯示已知的 sz，pass2/done 顯示已知的 dist
  const subLabel = (id: number): string | null => {
    if (f.phase === 'intro') return null
    if (f.phase === 'pass1' || f.phase === 'pass1done') {
      return f.szKnown[id] ? `sz${res.sz[id]}` : null
    }
    return f.distKnown[id] ? `f${res.dist[id]}` : null
  }

  // 對照讀數：暴力 BFS 的訪問次數 vs 換根的一遍規模
  const n = spec.n

  return (
    <DemoConsole
      label="换根 DP 推演"
      value={shapeId}
      onChange={choose}
      examples={RESTORE}
      panel={(
        <>
          <ShapeField shapes={SHAPES} value={shapeId} onChange={(shape) => choose(shape.id)} />
          <Field label="这棵树要走多少步">
            <dl className="rr__cost">
              <dt>每点各跑一遍 BFS，<M>{'O(n^2)'}</M></dt>
              <dd>{brute.ops}</dd>
              <dt>换根两遍 DFS，<M>{'O(n)'}</M></dt>
              <dd>{2 * n}</dd>
            </dl>
          </Field>
        </>
      )}
    >
      <StageFigure
        load={loadTree}
        props={sceneProps}
        onPick={jumpTo}
        legend={<StageLegend current="正在处理" source="值从这里来" chosen="换根经过" settled="已求出" />}
        height={Math.min(560, 170 + levels * 100)}
        flat={(
          <div className="rr__stage">
            <TreeCanvas
              nodes={nodes}
              maxDepth={maxDepth}
              nodeStyle={nodeStyle}
              edgeStyle={edgeStyle}
              subLabel={subLabel}
              ariaLabel="换根 DP 两遍扫描：第一遍自底向上求子树大小，第二遍顺边换根"
            />
          </div>
        )}
        table={{
          caption: '每个节点在这一步的状态',
          head: ['节点', '目前的父亲', 'sz', '距离和 f'],
          rows: stage.nodes.map((node) => [
            node.label,
            node.parent < 0 ? '根' : node.parent + 1,
            f.szKnown[node.id] ? res.sz[node.id] : '·',
            f.distKnown[node.id] ? res.dist[node.id] : '·',
          ]),
        }}
      />

      <InstrumentRail
        player={player}
        label="换根 DP 两遍扫描逐帧播放"
      />

      <SafeCaption html={f.caption} className="rr__caption" />
    </DemoConsole>
  )
}
