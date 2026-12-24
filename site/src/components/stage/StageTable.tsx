import { useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Table2, View } from 'lucide-react'
import { MB } from '../ui/Math'
import { SafeCaption } from '../dp-engine/SafeCaption'
import { useStepPlayer } from '../dp-engine/playback/useStepPlayer'
import { useRestart } from '../dp-engine/playback/useRestart.ts'
import type { StepPlayer } from '../dp-engine/playback/types.ts'
import type { VizModel } from '../dp-engine/types'
import { DemoTableViewport, InstrumentRail } from '../demos/shared'
import { StageCanvas } from './StageCanvas.tsx'
import { StageLegend } from './StageLegend.tsx'
import { StageProps } from './StageProps.tsx'
import { describeTable, writerIndex } from './tableModel.ts'
import { HEAD_COL, HEAD_ROW, stageHeight, stageWidth } from './tableLayout.ts'
import { STEP_SHARE, type StageStatus, type TableStage } from './stageTypes.ts'
import '../dp-engine/dp-viz.css'

const loadTable = () => import('./scenes/table.ts')

/** 與立體畫面同一步的真實表格：給讀屏、預繪製與沒有 WebGL 的瀏覽器。 */
function DataTable({ model, stage, cell }: { model: VizModel; stage: TableStage; cell: number }) {
  const row = (r: number) => stage.cells.slice(r * stage.cols, (r + 1) * stage.cols)
  return (
    <>
      <table className="stage-grid" style={{ '--stage-cell': `${cell}px` } as CSSProperties}>
        <colgroup>
          <col style={{ width: HEAD_ROW }} />
          {Array.from({ length: stage.cols }, (_, c) => <col key={c} style={{ width: cell }} />)}
        </colgroup>
        <thead>
          <tr style={{ height: HEAD_COL }}>
            <td />
            {Array.from({ length: stage.cols }, (_, c) => (
              <th key={c} scope="col">{model.colHeaderLabels?.[c] ?? c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: stage.rows }, (_, r) => (
            <tr key={r}>
              <th scope="row">{model.rowHeaderLabels?.[r] ?? r}</th>
              {row(r).map((item) => (
                <td
                  key={item.c}
                  className={`dp-cell${item.text === '·' ? ' blank' : ''}${item.state === 'idle' ? '' : ` is-${item.state}`}`}
                  aria-current={item.state === 'current' ? 'step' : undefined}
                >
                  {item.text}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {stage.below && (
        <table className="stage-grid stage-grid--below" style={{ '--stage-cell': `${cell}px` } as CSSProperties}>
          <caption>上一层</caption>
          <tbody>
            {stage.below.map((values, r) => (
              <tr key={r}>
                <th scope="row" style={{ width: HEAD_ROW }}>{model.rowHeaderLabels?.[r] ?? r}</th>
                {values.map((text, c) => (
                  <td key={c} className={`dp-cell${text === '·' ? ' blank' : ' is-settled'}`}>{text}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

interface Pieces {
  /** 參數台選中的零件；點情境道具會選中對應的那一件。 */
  selected?: number | null
  onSelect?: (id: number) => void
}

/** 一張立體表與它旁邊的情境道具；播到哪一步由外面的播放器決定。 */
function StageTableView({ model, player, title, selected = null, onSelect }: Pieces & {
  model: VizModel
  player: StepPlayer
  title?: ReactNode
}) {
  const [status, setStatus] = useState<StageStatus>('pending')
  const [tableOpen, setTableOpen] = useState(false)
  const [flat, setFlat] = useState(false)
  const scrollerRef = useRef<HTMLElement | null>(null)

  const index = Math.min(player.index, model.frames.length - 1)
  const frame = model.frames[index]
  const cell = model.cell ?? 48
  const layered = model.frames.some((candidate) => candidate.below)
  const stage = useMemo(() => describeTable(model, index), [model, index])
  const stepMs = (640 / player.speed) * STEP_SHARE
  const sceneProps = useMemo(
    () => ({ model, index, cell, stepMs, flat }),
    [model, index, cell, stepMs, flat],
  )

  const jumpTo = (id: number) => {
    const target = writerIndex(model, index, { r: Math.floor(id / model.cols), c: id % model.cols })
    if (target < 0) return
    player.pause()
    player.setIndex(target)
  }

  const showsTable = tableOpen || status !== 'ready'
  return (
    <div className="dpviz dpviz--stage" data-stage={status} data-table={tableOpen ? 'open' : 'closed'}>
      <div className="stage-bar">
        {title ? <h3 className="stage-bar__title">{title}</h3> : <StageLegend />}
        {status === 'ready' && !tableOpen && (
          <button type="button" aria-pressed={flat} onClick={() => setFlat((value) => !value)}>
            <View size={16} aria-hidden="true" /> 俯视
          </button>
        )}
        {status === 'ready' && (
          <button type="button" aria-pressed={tableOpen} onClick={() => setTableOpen((value) => !value)}>
            <Table2 size={16} aria-hidden="true" /> 查看数据表
          </button>
        )}
      </div>

      <div className="dpviz__stage">
        <DemoTableViewport
          label="DP 状态表；使用方向键或滚动查看完整表格"
          overviewLabel="DP 状态表横向位置"
          className="stage-viewport"
          scrollerRef={scrollerRef}
          focus={frame.active ? { key: index, start: HEAD_ROW + frame.active.c * cell, size: cell } : null}
        >
          <div
            className="stage-table"
            style={{
              '--stage-width': `${stageWidth(model.cols, cell)}px`,
              '--stage-height': `${stageHeight(model.rows, cell, layered)}px`,
            } as CSSProperties}
          >
            <StageCanvas
              load={loadTable}
              props={sceneProps}
              status={tableOpen && status === 'ready' ? 'pending' : status}
              onStatus={setStatus}
              onPick={jumpTo}
              scroller={scrollerRef}
            />
            <div className={showsTable ? 'stage-table__flat' : 'stage-hidden'}>
              <DataTable model={model} stage={stage} cell={cell} />
            </div>
          </div>
        </DemoTableViewport>
        {frame.prop && <StageProps prop={frame.prop} step={index} stepMs={stepMs} selected={selected} onSelect={onSelect} />}
      </div>
    </div>
  )
}

function StageNotes({ model, index }: { model: VizModel; index: number }) {
  const frame = model.frames[Math.min(index, model.frames.length - 1)]
  return (
    <div className="dpviz__panel">
      {frame.formula && (
        <div className="dpviz__formula">
          <MB>{frame.formula}</MB>
        </div>
      )}
      {frame.caption && <SafeCaption html={frame.caption} className="dpviz__caption" />}
    </div>
  )
}

/** DP 表的立體舞台：畫面在上，播放緊接其下，再來才是公式與講解。 */
export function StageTable({ model, ...pieces }: Pieces & { model: VizModel }) {
  const player = useStepPlayer(model.frames.length)
  useRestart(player, model)
  return (
    <div className="stage-run">
      <StageTableView model={model} player={player} {...pieces} />
      <InstrumentRail player={player} label="DP 表格逐帧播放" />
      <StageNotes model={model} index={player.index} />
    </div>
  )
}

export interface StageSide {
  title: ReactNode
  model: VizModel
}

/** 同一份輸入的兩種算法：同一條播放軌，兩張表走在同一步上。 */
export function StagePair({ sides, ...pieces }: Pieces & { sides: readonly [StageSide, StageSide] }) {
  const player = useStepPlayer(Math.max(...sides.map(({ model }) => model.frames.length)))
  useRestart(player, sides[0].model)
  return (
    <div className="stage-run">
      {sides.map(({ title, model }, i) => (
        <StageTableView key={i} title={title} model={model} player={player} {...pieces} />
      ))}
      <InstrumentRail player={player} label="DP 表格逐帧播放" />
      <div className="stage-run__notes">
        {sides.map(({ model }, i) => <StageNotes key={i} model={model} index={player.index} />)}
      </div>
    </div>
  )
}
