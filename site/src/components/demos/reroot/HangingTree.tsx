import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { StageFigure } from '../../stage/StageFigure.tsx'
import type { StageDataTable } from '../../stage/StageFigure.tsx'
import type { TreeStage } from '../../stage/stageTypes.ts'
import { TreeCanvas } from './TreeCanvas'
import type { NodeStyle } from './TreeCanvas'
import type { BuiltTree } from './rerootSolver'
import { layoutTree } from './rerootSolver'

const loadTree = () => import('../../stage/scenes/tree.ts')

const FLAT: Record<string, NodeStyle> = {
  current: { fill: 'var(--grad-accent)', stroke: 'var(--accent-1)', strokeWidth: 3, textFill: 'var(--text-on-accent)', r: 23 },
  chosen: { fill: 'color-mix(in srgb, var(--viz-chosen) 20%, var(--surface-3))', stroke: 'var(--viz-chosen)', strokeWidth: 2.5, textFill: 'var(--text-1)' },
  source: { fill: 'color-mix(in srgb, var(--viz-source) 16%, var(--surface-3))', stroke: 'var(--viz-source)', strokeWidth: 2, textFill: 'var(--text-1)' },
}
const PLAIN: NodeStyle = { fill: 'var(--surface-3)', stroke: 'var(--border-strong)', strokeWidth: 1.5, textFill: 'var(--text-1)' }
const FLOW = { chosen: 'var(--viz-chosen)', source: 'var(--viz-source)' }

/** 點一個節點就換一個看法的樹：立體的樹、同樣內容的平面樹與資料表。 */
export function HangingTree({ tree, stage, levels, picked, onPick, legend, table, label }: {
  tree: BuiltTree
  stage: TreeStage
  /** 換任何一個根時最深有幾層，鏡頭按它取景，換根時不會跳。 */
  levels: number
  picked: number
  onPick: (id: number) => void
  legend: ReactNode
  table: StageDataTable
  label: string
}) {
  const scene = useMemo(() => ({ tree: stage, levels, selected: picked, step: picked, stepMs: 760 }), [stage, levels, picked])
  const { nodes, maxDepth } = useMemo(() => layoutTree(tree), [tree])
  return (
    <StageFigure
      load={loadTree}
      props={scene}
      onPick={onPick}
      legend={legend}
      height={Math.min(560, 170 + levels * 100)}
      table={table}
      flat={(
        <div className="rr__stage">
          <TreeCanvas
            nodes={nodes}
            maxDepth={maxDepth}
            nodeStyle={(id) => FLAT[stage.nodes[id].state] ?? PLAIN}
            edgeStyle={(child) => {
              const edge = stage.edges.find(({ b }) => b === child)
              return edge?.flow
                ? { stroke: edge.chosen ? FLOW.chosen : FLOW.source, strokeWidth: 2.6 }
                : { stroke: 'var(--border-strong)', strokeWidth: 1.8 }
            }}
            subLabel={(id) => stage.nodes[id].lines.at(-1) ?? null}
            onNodeClick={onPick}
            ariaLabel={label}
          />
        </div>
      )}
    />
  )
}
