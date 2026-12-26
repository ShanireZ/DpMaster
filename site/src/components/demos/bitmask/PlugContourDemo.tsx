import { useMemo, useState } from 'react'
import { solvePlugLoops } from '../../../algorithms/bitmask-plug/index.ts'
import type { Plug, PlugStep } from '../../../algorithms/bitmask-plug/index.ts'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { GridField, RangeField } from '../console/fields.tsx'
import { resized } from '../console/random.ts'
import { InstrumentRail } from '../shared'
import { PLUG_EXAMPLES, randomPlug } from './bitParams.ts'
import './plug-contour-demo.css'

const loadContour = () => import('../../stage/scenes/contour.ts')

const LETTER: Record<Plug, string> = { 0: '·', 1: '(', 2: ')' }
const write = (contour: readonly Plug[]) => contour.map((plug) => LETTER[plug]).join(' ')

function describe({ action, left, up }: PlugStep): string {
  switch (action) {
    case 'blocked': return '这里是障碍，线不能经过。'
    case 'open': return '左边和上边都没有插头，线从下边和右边出去，新开一对括号。'
    case 'extend': return left
      ? `左边有一个插头「${LETTER[left]}」，线从这里继续走，括号不变。`
      : `上边有一个插头「${LETTER[up]}」，线从这里继续走，括号不变。`
    case 'merge': return left === up
      ? `两个相同的插头「${LETTER[left]}」在这里接上，剩下的两个线头里，靠里的那个要改括号。`
      : '左边的右括号接上上边的左括号，两段线连成一段，剩下的括号不变。'
    case 'close': return '这是最后一个空格，同一对括号在这里接上，整条线闭合。'
  }
}

/** 插頭 DP：一格一格推，輪廓線上只記線頭怎麼配對。 */
export default function PlugContourDemo() {
  const [cells, setCells] = useState(PLUG_EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const rows = cells.length
  const cols = cells[0].length
  const result = useMemo(() => solvePlugLoops(cells), [cells])
  const { steps, count, live } = result
  const player = useStepPlayer(Math.max(1, steps.length))
  useRestart(player, result)
  const index = Math.min(player.index, Math.max(0, steps.length - 1))
  const step: PlugStep | undefined = steps[index]
  const stage = useMemo(() => ({ cells, steps, index, selected }), [cells, steps, index, selected])
  const change = (next: number[][]) => {
    setSelected(null)
    setCells(next)
  }

  return (
    <DemoConsole
      label="插头推演"
      value={cells}
      onChange={change}
      examples={PLUG_EXAMPLES}
      random={randomPlug}
      panel={(
        <>
          <RangeField label="几行" value={rows} min={2} max={5} onChange={(next) => change(resized(cells, next, cols, () => 1))} />
          <RangeField label="几列" value={cols} min={2} max={5} onChange={(next) => change(resized(cells, rows, next, () => 1))} />
          <GridField label="1 要经过，0 是障碍" cells={cells} flips selected={selected} onSelect={setSelected} onChange={setCells} />
        </>
      )}
    >
      <StageFigure
        load={loadContour}
        props={stage}
        onPick={setSelected}
        height={420}
        legend={(
          <>
            <span><i data-role="current" /> 正在处理的格子</span>
            <span><i data-role="chosen" /> 已经铺好的线</span>
            <span><i data-role="source" /> 轮廓线上的插头</span>
          </>
        )}
        table={{
          caption: '每一格处理完之后的轮廓线',
          head: ['步', '格子', '左插头', '上插头', '轮廓线', '状态数'],
          rows: steps.map(({ row, col, left, up, contour }, i) => [i + 1, `${row + 1},${col + 1}`, LETTER[left], LETTER[up], write(contour), live[i]]),
        }}
        flat={(
          <div className="plug-flat" role="img" aria-label={step ? `处理第 ${step.row + 1} 行第 ${step.col + 1} 列` : '铺不成回路的网格'}>
            <svg viewBox={`-0.3 -0.3 ${cols + 0.6} ${rows + 0.6}`}>
              {cells.flatMap((line, r) => line.map((free, c) => (
                <rect key={`${r}-${c}`} x={c + 0.04} y={r + 0.04} width={0.92} height={0.92} data-free={free === 1} data-current={step?.row === r && step.col === c} />
              )))}
              {steps.slice(0, index + 1).flatMap(({ row, col, left, up, contour }, i) => [
                left && <path key={`${i}l`} d={`M${col} ${row + 0.5}h.5`} />,
                up && <path key={`${i}u`} d={`M${col + 0.5} ${row}v.5`} />,
                contour[col] && <path key={`${i}d`} d={`M${col + 0.5} ${row + 0.5}v.5`} />,
                contour[col + 1] && <path key={`${i}r`} d={`M${col + 0.5} ${row + 0.5}h.5`} />,
              ])}
            </svg>
            {step && <p>{write(step.contour)}</p>}
          </div>
        )}
      />
      {step ? (
        <>
          <InstrumentRail player={player} label="插头逐格播放" />
          <p className="demo-console__result">
            现在处理第 {step.row + 1} 行第 {step.col + 1} 列。{describe(step)}处理后轮廓线是 <b>{write(step.contour)}</b>，表里共有 {live[index]} 个状态。
          </p>
          <p className="demo-console__result">
            一条线走遍所有空格再闭合，共有 <b className="ok">{count}</b> 种铺法；画面是其中一种。
          </p>
        </>
      ) : (
        <p className="demo-console__result">这张网格<b className="bad">铺不成</b>一条走遍所有空格的回路。改几格障碍再试。</p>
      )}
    </DemoConsole>
  )
}
