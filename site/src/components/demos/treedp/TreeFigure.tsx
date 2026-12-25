import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { StageFigure } from '../../stage/StageFigure.tsx'
import type { StageDataTable } from '../../stage/StageFigure.tsx'
import type { TreeStage } from '../../stage/stageTypes.ts'
import { TreeCanvas } from './TreeCanvas'
import type { NodePaint } from './TreeCanvas'
import type { TreeLayout } from './treedpSolver'
import './treedp-demo.css'

const loadTree = () => import('../../stage/scenes/tree.ts')

const tinted = (token: string, share: number): NodePaint => ({ fill: `color-mix(in srgb, var(${token}) ${share}%, var(--surface-3))`, stroke: `var(${token})`, strokeWidth: 2, textColor: 'var(--text-1)' })
const FLAT: Record<string, NodePaint> = {
  current: { fill: 'var(--grad-accent)', stroke: 'var(--accent-2)', strokeWidth: 2.6, textColor: 'var(--text-on-accent)' },
  chosen: tinted('--viz-chosen', 26),
  source: tinted('--viz-source', 16),
  settled: tinted('--accent-1', 12),
}
const PLAIN: NodePaint = { fill: 'var(--surface-3)', stroke: 'var(--border-strong)', strokeWidth: 1.6, textColor: 'var(--text-1)' }

/** 一棵根固定的樹：立體舞台、平面樹與資料表共用同一份階段資料。 */
export function TreeFigure({ stage, layout, selected, step = 0, stepMs = 760, onPick, legend, table, label }: {
  stage: TreeStage
  layout: TreeLayout
  selected: number | null
  step?: number
  stepMs?: number
  onPick: (id: number) => void
  legend: ReactNode
  table: StageDataTable
  label: string
}) {
  const scene = useMemo(() => ({ tree: stage, levels: stage.maxDepth, selected, step, stepMs }), [stage, selected, step, stepMs])
  return (
    <StageFigure
      load={loadTree}
      props={scene}
      onPick={onPick}
      legend={legend}
      height={Math.min(560, 170 + stage.maxDepth * 100 + (stage.order ? 110 : 0))}
      table={table}
      flat={(
        <div className="td__stage">
          <TreeCanvas
            layout={layout}
            ariaLabel={label}
            paintNode={(id) => {
              const node = stage.nodes.find((candidate) => candidate.id === id)!
              return { ...(FLAT[node.state] ?? PLAIN), sub: node.lines }
            }}
            edgeActive={(a, b) => stage.edges.some((edge) => edge.chosen && [edge.a, edge.b].includes(a) && [edge.a, edge.b].includes(b))}
          />
        </div>
      )}
    />
  )
}
