import { useMemo, useState } from 'react'
import { Sigma } from 'lucide-react'
import { SafeCaption } from '../../dp-engine/SafeCaption'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { InstrumentRail } from '../shared'
import { layoutFrames } from './boardSolver'
import { solveKingsBoard } from '../../../algorithms/bitmask-board/index.ts'
import './bitmask-demo.css'

/** 狀壓的一行 → 人讀得懂的列號（1-based）。 */
const columnsOf = (mask: number, size: number) =>
  Array.from({ length: size }, (_, c) => c).filter((c) => (mask >> c) & 1).map((c) => c + 1).join('、')

const loadBoard = () => import('../../stage/scenes/board.ts')

interface Params {
  size: number
  kings: number
}

const EXAMPLES: ConsoleExample<Params>[] = [
  { name: '4×4 放 4 个', value: { size: 4, kings: 4 } },
  { name: '5×5 只有一种放法', value: { size: 5, kings: 9 } },
  { name: '6×6 放满 9 个', value: { size: 6, kings: 9 } },
  { name: '4×4 放不下 5 个', value: { size: 4, kings: 5 } },
]

const random = (): Params => {
  const size = between(3, 6)
  return { size, kings: between(1, Math.ceil(size / 2) ** 2) }
}

export default function BoardDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const { size: N, kings: K } = params
  const [showCount, setShowCount] = useState(false)

  const solution = useMemo(() => solveKingsBoard(N, K), [N, K])
  const layout = solution.layout
  const frames = useMemo(
    () => (layout ? layoutFrames(N, K, layout) : []),
    [N, K, layout],
  )
  const total = showCount ? solution.total : null

  const p = useStepPlayer(frames.length)
  const frame = frames.length ? frames[Math.min(p.index, frames.length - 1)] : null

  const change = (next: Params) => {
    setShowCount(false)
    p.reset()
    setParams({ ...next, kings: Math.min(next.kings, next.size ** 2) })
  }

  const CELL = 44
  const boardPx = N * CELL

  // 當前應顯示的各行 mask（已確定的行）
  const sceneProps = useMemo(() => {
    const rows = frame?.rows ?? []
    const activeRow = frame?.activeRow ?? -1
    const above = activeRow > 0 ? rows[activeRow - 1] ?? 0 : 0
    // 上一行的王攻擊到的列：正下方與兩條斜線。
    const attacked = (above << 1) | above | (above >> 1)
    const blocked = Array.from({ length: N }, (_, c) => c).filter((c) => (attacked >> c) & 1)
    return { size: N, rows, activeRow, blocked }
  }, [frame, N])
  const { rows, blocked } = sceneProps

  return (
    <DemoConsole
      label="互不侵犯推演"
      value={params}
      onChange={change}
      examples={EXAMPLES}
      random={random}
      panel={(
        <>
          <RangeField label="棋盘边长 N" value={N} min={3} max={6} onChange={(size) => change({ size, kings: K })} />
          <RangeField label="放几个王 K" value={K} min={1} max={N * N} onChange={(kings) => change({ size: N, kings })} />
        </>
      )}
    >
      {!layout ? (
        <div className="bm__note bm__note--warn">
          在 {N}×{N} 的棋盘上放不下 <b>{K}</b> 个互不攻击的王（K 太大）——减小 K 或增大 N 再试。
        </div>
      ) : (
        <>
          <StageFigure
            load={loadBoard}
            props={sceneProps}
            height={400}
            legend={(
              <>
                <span><i data-role="current" /> 当前行</span>
                <span><i data-role="invalid" /> 被上一行的王攻击</span>
              </>
            )}
            flat={(
              <div className="bm__board-stage">
                <svg viewBox={`0 0 ${boardPx} ${boardPx}`} width={boardPx} height={boardPx} role="img" aria-label="互不侵犯棋盘逐行放置">
                  {Array.from({ length: N }, (_, r) =>
                    Array.from({ length: N }, (_, c) => {
                      const isActive = frame?.activeRow === r
                      const settledRow = r < rows.length
                      const hasKing = settledRow && ((rows[r] >> c) & 1) === 1
                      const dark = (r + c) % 2 === 1
                      return (
                        <g key={`${r}-${c}`} transform={`translate(${c * CELL},${r * CELL})`}>
                          <rect
                            width={CELL}
                            height={CELL}
                            fill={
                              isActive
                                ? 'color-mix(in srgb, var(--viz-current) 16%, var(--surface-3))'
                                : dark
                                  ? 'var(--surface-2)'
                                  : 'var(--surface-3)'
                            }
                            stroke="var(--border)"
                            strokeWidth="1"
                          />
                          {hasKing && (
                            <g transform={`translate(${CELL / 2},${CELL / 2})`}>
                              <circle r={CELL * 0.3} fill="var(--grad-accent)" stroke="var(--accent-2)" strokeWidth="1.5" />
                              <text y="4" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--text-on-accent)">
                                ♔
                              </text>
                            </g>
                          )}
                        </g>
                      )
                    }),
                  )}
                  {frame?.activeRow != null && frame.activeRow >= 0 && (
                    <rect
                      x="0"
                      y={frame.activeRow * CELL}
                      width={boardPx}
                      height={CELL}
                      fill="none"
                      stroke="var(--viz-current)"
                      strokeWidth="2.5"
                      rx="3"
                    />
                  )}
                </svg>
              </div>
            )}
            table={{
              caption: '每一行的摆法',
              head: ['行', '王所在的列', '被上一行攻击的列'],
              rows: Array.from({ length: N }, (_, r) => [
                r + 1,
                r >= rows.length ? '·' : columnsOf(rows[r], N) || '不放',
                r === frame?.activeRow ? blocked.map((c) => c + 1).join('、') || '无' : '·',
              ]),
            }}
          />

          <InstrumentRail
            player={p}
            label="棋盘布局逐帧播放"
          />

          <SafeCaption html={frame?.caption ?? ''} className="bm__caption" />

          <div className="bm__count-row">
            <button type="button" className="bm__count-btn" onClick={() => setShowCount((s) => !s)}>
              <Sigma size={15} /> {showCount ? '收起方案总数' : '看方案总数（状压 DP）'}
            </button>
            {showCount && total != null && (
              <span className="bm__count-out">
                {N}×{N} 放 {K} 个互不攻击的王，合法布局共 <b>{total}</b> 种（演示只展示了其中一种）。
              </span>
            )}
          </div>
        </>
      )}
    </DemoConsole>
  )
}
