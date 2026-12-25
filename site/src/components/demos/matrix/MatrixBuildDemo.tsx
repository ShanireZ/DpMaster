import { useMemo, useState } from 'react'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { STEP_SHARE } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { InstrumentRail } from '../shared'
import { ADVANCES, advanceStates, randomCoef, RECURRENCE_EXAMPLES } from './matrixParams.ts'

const loadRecurrence = () => import('../../stage/scenes/recurrence.ts')

const term = (back: number) => (back === 0 ? 'a[x]' : `a[x−${back}]`)
const sum = (coef: readonly number[]) =>
  coef.flatMap((value, i) => (value === 0 ? [] : [`${value === 1 ? '' : `${value}·`}${term(i + 1)}`])).join(' + ') || '0'

/** 改遞推係數，矩陣跟著變；每按一步，同一個矩陣把狀態往前推一項。 */
export default function MatrixBuildDemo() {
  const [coef, setCoef] = useState(RECURRENCE_EXAMPLES[0].value)
  const [picked, setPicked] = useState(0)
  const { matrix, states } = useMemo(() => advanceStates(coef), [coef])
  const player = useStepPlayer(ADVANCES)
  useRestart(player, states)
  const at = Math.min(player.index, ADVANCES - 1)
  const order = coef.length
  const row = Math.min(picked, order - 1)
  const stepMs = (1000 / player.speed) * STEP_SHARE
  const scene = useMemo(() => ({ matrix, old: states[at], next: states[at + 1], row, step: at, stepMs }), [matrix, states, at, row, stepMs])
  const change = (next: number[]) => {
    setPicked(0)
    setCoef(next)
  }
  const x = order + at + 1

  return (
    <DemoConsole
      label="构造转移矩阵"
      value={coef}
      onChange={change}
      examples={RECURRENCE_EXAMPLES}
      random={randomCoef}
      panel={(
        <ListField
          label="递推系数，从 a[x−1] 开始"
          values={coef}
          min={0}
          max={3}
          least={2}
          most={4}
          selected={null}
          onSelect={() => setPicked(0)}
          onChange={change}
          create={() => 1}
        />
      )}
    >
      <StageFigure
        load={loadRecurrence}
        props={scene}
        onPick={(target) => setPicked(Math.floor(target / (order + 1)))}
        height={430}
        legend={<StageLegend current={null} source="流进这一行的旧项" chosen="选中的一行" settled={null} />}
        table={{
          caption: `转移矩阵与 x = ${x} 时的状态`,
          head: ['行', ...coef.map((_, i) => term(i + 1)), '算出', '值'],
          rows: matrix.map((cells, r) => [r + 1, ...cells, term(r), states[at + 1][r]]),
        }}
        flat={(
          <div className="track-flat">
            {matrix.map((cells, r) => (
              <div key={r} className="track-flat__row">
                <span>{term(r)}</span>
                <div>{cells.map((value, c) => <i key={c} data-tone={r === row && value ? 'chosen' : 'plain'} style={{ width: `${100 / order}%` }}>{value}</i>)}</div>
              </div>
            ))}
          </div>
        )}
      />
      <InstrumentRail player={player} label="逐项推进播放" />
      <p className="demo-console__result">
        第 {row + 1} 行：<b>{term(row)} = {sum(matrix[row])}</b>。
        {row === 0 ? '这一行放递推系数，真正做加法。' : '旧状态里现成的一项，原样往下移一格。'}
      </p>
      <p className="demo-console__result">
        前 {order} 项都是 1，推进到 x = {x}：a[{x}] = <b className="ok">{states[at + 1][0]}</b>。演示把状态竖着写、放在矩阵右边；正文把状态横着写，矩阵转置，结果相同。
      </p>
    </DemoConsole>
  )
}
