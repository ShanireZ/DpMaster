import { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { StagePair } from '../../stage/StageTable.tsx'
import type { VizModel } from '../../dp-engine/types.ts'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { GroupPanel } from './GroupPanel.tsx'
import { randomGroups } from './groupParams.ts'
import type { GroupExample } from './groupParams.ts'
import { groupOrderCorrect, groupOrderWrong } from './groupOrderSolver.ts'

const EXAMPLES: GroupExample[] = [
  { name: '同组两件都被选', value: { groups: [[{ w: 2, v: 3 }, { w: 3, v: 4 }]], cap: 5 } },
  { name: '两组都多选了', value: { groups: [[{ w: 1, v: 2 }, { w: 2, v: 3 }], [{ w: 2, v: 4 }, { w: 3, v: 5 }]], cap: 8 } },
  { name: '容量小，看不出错', value: { groups: [[{ w: 3, v: 4 }, { w: 4, v: 6 }]], cap: 5 } },
]

const finalValue = (model: VizModel, cap: number) => model.frames.at(-1)!.values[0][cap] ?? 0

/** 容量迴圈與組內迴圈對調的後果：同一組的件會疊在一起。 */
export default function GroupOrderContrastDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const { groups, cap } = params
  const [right, wrong] = useMemo(() => [groupOrderCorrect(groups, cap), groupOrderWrong(groups, cap)], [groups, cap])
  const [a, b] = [finalValue(right, cap), finalValue(wrong, cap)]

  return (
    <DemoConsole
      label="分组背包循环次序对照"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={EXAMPLES}
      random={randomGroups}
      panel={<GroupPanel value={params} selected={selected} onSelect={setSelected} onChange={setParams} />}
    >
      <StagePair
        sides={[
          { title: <span data-tone="ok"><Check size={16} aria-hidden="true" /> 组 → 容量 → 组内物品</span>, model: right },
          { title: <span data-tone="bad"><X size={16} aria-hidden="true" /> 组 → 组内物品 → 容量</span>, model: wrong },
        ]}
        selected={selected}
        onSelect={setSelected}
      />
      <p className="demo-console__result">
        {b > a
          ? <>正确次序 <b className="ok">f[{cap}] = {a}</b>，每组至多一件；对调之后 <b className="bad">f[{cap}] = {b}</b>，同组选了多件，多算了 <b className="bad">{b - a}</b>。</>
          : <>正确次序 <b className="ok">f[{cap}] = {a}</b>，对调之后 <b className="bad">f[{cap}] = {b}</b>。这组数据里，同组多选没有让结果变大，两边碰巧一样。</>}
      </p>
    </DemoConsole>
  )
}
