import { useMemo, useState } from 'react'
import { traceMatrixPower } from '../../../algorithms/matrix-power/index.ts'
import type { Matrix } from '../../../algorithms/matrix-power/index.ts'
import { useRestart } from '../../dp-engine/playback/useRestart.ts'
import { useStepPlayer } from '../../dp-engine/playback/useStepPlayer'
import { StageFigure } from '../../stage/StageFigure.tsx'
import { StageLegend } from '../../stage/StageLegend.tsx'
import { STEP_SHARE } from '../../stage/stageTypes.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { RangeField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { InstrumentRail } from '../shared'
import { FIBONACCI, POWER_EXAMPLES } from './matrixParams.ts'

const loadPowers = () => import('../../stage/scenes/powers.ts')
const write = (matrix: Matrix) => matrix.map((row) => row.join(' ')).join(' / ')

/** 指數從低位走到高位：冪每步自乘一次，那一位是 1 才乘進結果。 */
export default function MatrixPowerDemo() {
  const [n, setN] = useState(POWER_EXAMPLES[0].value)
  const steps = useMemo(() => traceMatrixPower(FIBONACCI, n), [n])
  const player = useStepPlayer(steps.length)
  useRestart(player, steps)
  const at = Math.min(player.index, steps.length - 1)
  const { bit, used, power, result } = steps[at]
  const stepMs = (900 / player.speed) * STEP_SHARE
  const scene = useMemo(() => ({ steps, step: at, stepMs }), [steps, at, stepMs])
  const products = steps.length - 1 + steps.filter((step) => step.used).length

  return (
    <DemoConsole
      label="矩阵快速幂推演"
      value={n}
      onChange={setN}
      examples={POWER_EXAMPLES}
      random={() => between(1, 30)}
      panel={<RangeField label="指数 n" value={n} min={1} max={30} onChange={setN} />}
    >
      <StageFigure
        load={loadPowers}
        props={scene}
        onPick={(target) => {
          player.pause()
          player.setIndex(target)
        }}
        height={400}
        legend={<StageLegend current="正在看的位" source={null} chosen="乘进结果的幂" settled={null} />}
        table={{
          caption: `M 的 ${n} 次方，从低位到高位`,
          head: ['位', '值', '倍增的幂', '矩阵', '结果'],
          rows: steps.map((step) => [step.bit, step.used ? 1 : 0, `M^${2 ** step.bit}`, write(step.power), write(step.result)]),
        }}
        flat={(
          <div className="track-flat">
            {[{ name: `M^${2 ** bit}`, matrix: power, tone: used ? 'chosen' : 'plain' }, { name: '结果', matrix: result, tone: 'plain' }].map(({ name, matrix, tone }) => (
              <div key={name} className="track-flat__row">
                <span>{name}</span>
                <div>{matrix.flat().map((value, i) => <i key={i} data-tone={tone} style={{ width: '25%' }}>{value}</i>)}</div>
              </div>
            ))}
          </div>
        )}
      />
      <InstrumentRail player={player} label="矩阵快速幂逐帧播放" />
      <p className="demo-console__result">
        {bit === 0 ? <>从 M 开始。</> : <>M<sup>{2 ** (bit - 1)}</sup> 自乘得到 M<sup>{2 ** bit}</sup>。</>}
        {used ? <>第 {bit} 位是 <b className="ok">1</b>，乘进结果。</> : <>第 {bit} 位是 <b>0</b>，结果不变。</>}
      </p>
      <p className="demo-console__result">
        M<sup>{n}</sup> 左上角是 F({n + 1}) = <b className="ok">{steps[steps.length - 1].result[0][0]}</b>。快速幂做 <b className="ok">{products}</b> 次矩阵乘法，逐个连乘要 <b className="bad">{n - 1}</b> 次。
      </p>
    </DemoConsole>
  )
}
