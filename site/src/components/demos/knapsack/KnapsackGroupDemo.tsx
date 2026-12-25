import { useMemo, useState } from 'react'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import { GroupPanel } from './GroupPanel.tsx'
import { randomGroups } from './groupParams.ts'
import type { GroupExample } from './groupParams.ts'
import { group2D } from './groupSolver.ts'

const EXAMPLES: GroupExample[] = [
  { name: '两组各两件', value: { groups: [[{ w: 2, v: 3 }, { w: 3, v: 4 }], [{ w: 2, v: 2 }, { w: 4, v: 5 }]], cap: 6 } },
  { name: '贵的反而不选', value: { groups: [[{ w: 5, v: 7 }, { w: 2, v: 4 }], [{ w: 3, v: 5 }]], cap: 5 } },
  { name: '有一组选不进', value: { groups: [[{ w: 4, v: 9 }], [{ w: 3, v: 4 }, { w: 2, v: 3 }], [{ w: 5, v: 6 }]], cap: 6 } },
]

/** 分組揹包：每一行只從上一行取值，所以一組最多貢獻一件。 */
export default function KnapsackGroupDemo() {
  const [params, setParams] = useState(EXAMPLES[0].value)
  const [selected, setSelected] = useState<number | null>(null)
  const model = useMemo(() => group2D(params.groups, params.cap), [params])

  return (
    <DemoConsole
      label="分组背包推演"
      value={params}
      onChange={(next) => {
        setSelected(null)
        setParams(next)
      }}
      examples={EXAMPLES}
      random={randomGroups}
      panel={<GroupPanel value={params} selected={selected} onSelect={setSelected} onChange={setParams} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
    </DemoConsole>
  )
}
