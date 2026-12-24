import { useMemo, useState } from 'react'
import { M } from '../../ui/Math'
import { SafeCaption } from '../../dp-engine/SafeCaption'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { STEP_SHARE } from '../../stage/stageTypes.ts'
import { rerootStage } from '../../stage/treeModel.ts'
import { InstrumentRail, VizStateKey } from '../shared'
import { buildTree, layoutTree, rerootDistSum, rerootFrames, bruteDistSum } from './rerootSolver'
import type { Edge } from './rerootSolver'
import { TreeCanvas } from './TreeCanvas'
import type { NodeStyle, EdgeStyle } from './TreeCanvas'
import './reroot-demo.css'

// 三棵預置小樹（0-based 邊）。故意選形狀不同，讓「換根系數」的正負對比明顯。
const TREES: { key: string; label: string; n: number; edges: Edge[] }[] = [
  {
    key: 'chain',
    label: '链 (6 点)',
    n: 6,
    edges: [
      { u: 0, v: 1 },
      { u: 1, v: 2 },
      { u: 2, v: 3 },
      { u: 3, v: 4 },
      { u: 4, v: 5 },
    ],
  },
  {
    key: 'star',
    label: '星形 (6 点)',
    n: 6,
    edges: [
      { u: 0, v: 1 },
      { u: 0, v: 2 },
      { u: 0, v: 3 },
      { u: 0, v: 4 },
      { u: 0, v: 5 },
    ],
  },
  {
    key: 'bushy',
    label: '分叉树 (7 点)',
    n: 7,
    edges: [
      { u: 0, v: 1 },
      { u: 0, v: 2 },
      { u: 1, v: 3 },
      { u: 1, v: 4 },
      { u: 2, v: 5 },
      { u: 2, v: 6 },
    ],
  },
]

const loadTree = () => import('../../stage/scenes/tree.ts')

export default function RerootTwoPassDemo() {
  const [treeKey, setTreeKey] = useState('bushy')
  const spec = TREES.find((t) => t.key === treeKey) ?? TREES[2]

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
  const step = Math.min(player.index, frames.length - 1)
  const f = frames[step]
  const stage = stages[step]
  const stepMs = (640 / player.speed) * STEP_SHARE
  const sceneProps = useMemo(() => ({ tree: stage, levels, step, stepMs }), [stage, levels, step, stepMs])

  // 點節點：跳到它在目前這一遍被結算的那一步。
  const jumpTo = (id: number) => {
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

  const phasePill =
    f.phase === 'pass1' || f.phase === 'pass1done' ? (
      <span className="rr__phase p1">第一遍 · 求 sz[]</span>
    ) : f.phase === 'pass2' ? (
      <span className="rr__phase p2">第二遍 · 换根</span>
    ) : f.phase === 'done' ? (
      <span className="rr__phase p2">完成 · O(n)</span>
    ) : (
      <span className="rr__phase">准备</span>
    )

  // 對照讀數：暴力 BFS 的訪問次數 vs 換根的一遍規模
  const n = spec.n

  return (
    <div>
      <div className="rr__phase-row">{phasePill}</div>
      <StageFigure
        load={loadTree}
        props={sceneProps}
        onPick={jumpTo}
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
        secondary={<VizStateKey />}
      />

      <SafeCaption html={f.caption} className="rr__caption" />

      <div className="rr__toolbar">
        <span className="rr__toolbar-label">选一棵树</span>
        <div className="rr__tree-picker" role="group" aria-label="选择树形">
          {TREES.map((t) => (
            <button type="button"
              key={t.key}
              className={`rr__tree-pill${t.key === treeKey ? ' on' : ''}`}
              onClick={() => {
                player.reset()
                setTreeKey(t.key)
              }}
              aria-pressed={t.key === treeKey}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rr__cmp">
        <div className="rr__cmp-card brute">
          <div className="k">暴力 · 每点各跑一遍 BFS</div>
          <div className="v">
            O(n²) · 共访问 {brute.ops} 次
          </div>
        </div>
        <div className="rr__cmp-card reroot">
          <div className="k">换根 · 两遍 DFS 合计</div>
          <div className="v">O(n) · 约 {2 * n} 步</div>
        </div>
      </div>
      <div className="rr__dist-legend">
        <span>
          <span className="sw" style={{ background: 'var(--viz-source)' }} />第一遍点亮 = sz[] 已求
        </span>
        <span>
          <span className="sw" style={{ background: 'var(--viz-chosen)' }} />第二遍点亮 = 该点距离和已求
        </span>
        <span>
          <span className="sw" style={{ background: 'var(--accent-1)' }} />当前处理 / 当前根
        </span>
      </div>
      <p style={{ marginTop: 'var(--sp-3)', fontSize: 13, color: 'var(--text-3)' }}>
        暴力的 <M>{'O(n^2)'}</M> 是「每个点都从头 BFS 一遍」；换根只走两遍 DFS 就把全部 <M>{'n'}</M> 个点的答案填满。
      </p>
    </div>
  )
}
