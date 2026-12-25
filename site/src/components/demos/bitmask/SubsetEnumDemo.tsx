import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { GridField } from '../console/fields.tsx'
import { between } from '../console/random.ts'
import { SUBSET_EXAMPLES } from './bitParams.ts'
import { popcount, subsetTable, toBits } from './subsetSolver'

const WIDTH = 4

/** 枚舉子集：每一步都由上一個子集減 1 再與母集按位與得來。 */
export default function SubsetEnumDemo() {
  const [source, setSource] = useState(SUBSET_EXAMPLES[0].value)
  const [bit, setBit] = useState<number | null>(null)
  const model = useMemo(() => (source === 0 ? null : subsetTable(source, WIDTH)), [source])
  const members = toBits(source, WIDTH).flatMap((on, i) => (on ? [i] : []))

  return (
    <DemoConsole
      label="枚举子集推演"
      value={source}
      onChange={setSource}
      examples={SUBSET_EXAMPLES}
      random={() => between(1, 15)}
      panel={(
        <GridField
          label="母集 S，从左到右是第 3 位到第 0 位"
          cells={[toBits(source, WIDTH).reverse()]}
          flips
          selected={bit}
          onSelect={setBit}
          onChange={([row]) => setSource(parseInt(row.join(''), 2))}
        />
      )}
    >
      {model ? (
        <>
          <StageTable model={model} />
          <p className="demo-console__result">
            S = {'{'}{members.join('、')}{'}'} 有 {popcount(source)} 个元素，非空子集共 2<sup>{popcount(source)}</sup> − 1 = <b className="ok">{model.rows}</b> 个，每个只经过一次。
          </p>
        </>
      ) : (
        <p className="demo-console__result">母集是空的，<b className="bad">没有非空子集</b>。先放入一个元素。</p>
      )}
    </DemoConsole>
  )
}
