import { useMemo, useState } from 'react'
import { solveStockFsm } from '../../../algorithms/linear-fsm/index.ts'
import { StageTable } from '../../stage/StageTable.tsx'
import { DemoConsole } from '../console/DemoConsole.tsx'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { ListField } from '../console/fields.tsx'
import { between, list } from '../console/random.ts'
import { stockTable } from './fsmSolver'

const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '几次涨跌', value: [7, 1, 5, 3, 6, 4] },
  { name: '一路上涨', value: [1, 2, 3, 4, 5] },
  { name: '冷却会少赚', value: [2, 4, 1, 7, 3] },
]
const MODES = [{ id: 'free', label: '随时可买' }, { id: 'cool', label: '卖出后冷却一天' }]

/** 股票買賣：空倉與持有兩個狀態逐日更新，可加一天冷卻。 */
export default function StockStateDemo() {
  const [prices, setPrices] = useState(EXAMPLES[0].value)
  const [mode, setMode] = useState('free')
  const [selected, setSelected] = useState<number | null>(null)
  const cooldown = mode === 'cool'
  const model = useMemo(() => stockTable(prices, cooldown), [prices, cooldown])
  const free = solveStockFsm(prices, false).profit
  const cooled = solveStockFsm(prices, true).profit

  return (
    <DemoConsole
      label="股票买卖推演"
      value={prices}
      onChange={(next) => {
        setSelected(null)
        setPrices(next)
      }}
      examples={EXAMPLES}
      random={() => list(between(5, 9), () => between(1, 20))}
      modes={MODES}
      mode={mode}
      onMode={setMode}
      panel={<ListField label="每天的股价" values={prices} min={1} max={20} least={2} most={9} selected={selected} onSelect={setSelected} onChange={setPrices} create={() => 5} />}
    >
      <StageTable model={model} selected={selected} onSelect={setSelected} />
      <p className="demo-console__result">
        {!cooldown ? (
          <>不限买卖次数，最多赚 <b className="ok">{free}</b>。</>
        ) : free > cooled ? (
          <>最多赚 <b className="ok">{cooled}</b>，比没有冷却少 <b className="bad">{free - cooled}</b>。</>
        ) : (
          <>最多赚 <b className="ok">{cooled}</b>，这组股价不受冷却影响。</>
        )}
      </p>
    </DemoConsole>
  )
}
