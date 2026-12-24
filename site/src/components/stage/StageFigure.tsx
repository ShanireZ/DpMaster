import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { RotateCcw, Table2 } from 'lucide-react'
import { StageCanvas } from './StageCanvas.tsx'
import type { StageCanvasProps } from './StageCanvas.tsx'
import type { StageStatus } from './stageTypes.ts'

export interface StageDataTable {
  caption: string
  head: string[]
  rows: (string | number)[][]
}

/** 可轉動的圖：flat 是原本的平面圖（載入前與沒有 WebGL 時顯示），table 是同一步的資料。 */
export function StageFigure<P>({
  load,
  props,
  flat,
  table,
  height,
  legend,
  onPick,
}: Pick<StageCanvasProps<P>, 'load' | 'props' | 'onPick'> & {
  flat: ReactNode
  table: StageDataTable
  height: number
  legend?: ReactNode
}) {
  const [status, setStatus] = useState<StageStatus>('pending')
  const [tableOpen, setTableOpen] = useState(false)
  const [recenter, setRecenter] = useState(0)
  return (
    <div className="stage-figure" data-stage={status} data-table={tableOpen ? 'open' : 'closed'}>
      <div className="stage-bar">
        {legend && <div className="stage-bar__legend">{legend}</div>}
        {status === 'ready' && !tableOpen && (
          <button type="button" onClick={() => setRecenter((count) => count + 1)}>
            <RotateCcw size={16} aria-hidden="true" /> 回正
          </button>
        )}
        <button type="button" aria-pressed={tableOpen} onClick={() => setTableOpen((value) => !value)}>
          <Table2 size={16} aria-hidden="true" /> 查看数据表
        </button>
      </div>
      <div className="stage-figure__view" style={{ '--stage-height': `${height}px` } as CSSProperties}>
        <div className="stage-figure__flat">{flat}</div>
        <StageCanvas
          load={load}
          props={props}
          status={status}
          onStatus={setStatus}
          onPick={onPick}
          recenter={recenter}
          turns
        />
        <div className={tableOpen ? 'stage-figure__table' : 'stage-hidden'}>
          <table className="stage-data">
            <caption>{table.caption}</caption>
            <thead>
              <tr>{table.head.map((label) => <th key={label} scope="col">{label}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row[0]}>{row.map((value, i) => <td key={table.head[i]}>{value}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
