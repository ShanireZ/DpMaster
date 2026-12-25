import { useMemo } from 'react'
import { StageFigure } from './StageFigure.tsx'
import type { StageDataTable } from './StageFigure.tsx'
import type { Track } from './stageTypes.ts'

const loadTracks = () => import('./scenes/tracks.ts')

/** 單獨成圖的量槽：長度就是數量，前後幾道直接比長短。 */
export function TrackFigure({ rows, table, legend, height = 340, selected = null, onPick }: {
  rows: Track[]
  table: StageDataTable
  legend?: string
  height?: number
  selected?: number | null
  onPick?: (id: number) => void
}) {
  const props = useMemo(
    () => ({ prop: { kind: 'tracks' as const, rows }, selected, step: 0, stepMs: 560 }),
    [rows, selected],
  )
  return (
    <StageFigure
      load={loadTracks}
      props={props}
      onPick={onPick}
      height={height}
      table={table}
      legend={legend && <span>{legend}</span>}
      flat={(
        <div className="track-flat">
          {rows.map((row, r) => (
            <div key={row.key ?? r} className="track-flat__row">
              <span>{row.label}</span>
              <div>
                {row.pieces.map((piece, i) => (
                  <i key={i} data-tone={piece.tone} style={{ width: `${(piece.w / row.length) * 100}%` }}>{piece.text}</i>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    />
  )
}
