import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { GridField, NumberTable } from '../console/fields.tsx'
import { COVER_EXAMPLES, ELEMENTS, randomCover } from './bitParams.ts'
import { coverTable, solveCover, toBits } from './coverSolver'
import type { Choice } from './coverSolver'

const letter = (index: number) => String.fromCharCode(65 + index)

/** 集合覆蓋：每個選擇是一個 mask，按位或把 S 推向全集。 */
export default function CoverDemo() {
  const [choices, setChoices] = useState<Choice[]>(COVER_EXAMPLES[0].value)
  const [cell, setCell] = useState<number | null>(null)
  const { model, result } = useMemo(() => ({ model: coverTable(choices), result: solveCover(ELEMENTS, choices) }), [choices])

  return (
    <DemoConsole
      label="集合覆盖推演"
      value={choices}
      onChange={setChoices}
      examples={COVER_EXAMPLES}
      random={randomCover}
      panel={(
        <>
          <GridField
            label="每行一个选择 A、B、C，点格子决定它盖不盖元素 3、2、1、0"
            cells={choices.map(({ cover }) => toBits(cover, ELEMENTS).reverse())}
            flips
            selected={cell}
            onSelect={setCell}
            onChange={(cells) => setChoices(choices.map(({ cost }, i) => ({ cost, cover: parseInt(cells[i].join(''), 2) })))}
          />
          <NumberTable
            label="每个选择的代价"
            unit="选择"
            names={choices.map((_, i) => letter(i))}
            columns={[{ key: 'cost', label: '代价', min: 1, max: 15 }]}
            rows={choices.map(({ cost }) => ({ cost }))}
            selected={cell === null ? null : Math.floor(cell / ELEMENTS)}
            onSelect={(row) => setCell(row === null ? null : row * ELEMENTS)}
            onChange={(rows) => setChoices(choices.map(({ cover }, i) => ({ cover, cost: rows[i].cost })))}
          />
        </>
      )}
    >
      <StageTable model={model} />
      <p className="demo-console__result">
        {result.ans < 0
          ? <><b className="bad">盖不满</b>：总有元素没有任何选择管它。</>
          : <>盖满 4 个元素，最少花 <b className="ok">{result.ans}</b>：用 {result.picks.map(letter).join('、')}。</>}
      </p>
    </DemoConsole>
  )
}
