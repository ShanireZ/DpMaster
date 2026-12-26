import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { BarTone, StageProp } from '../../stage/stageTypes.ts'
import { solveStockFsm } from '../../../algorithms/linear-fsm/index.ts'
import { recordLinearFsm } from '../../../algorithms/linear-fsm/internal.ts'

function settled(values: (number | null)[][]): Record<string, CellState> {
  const states: Record<string, CellState> = {}
  for (let row = 0; row < values.length; row++) {
    for (let column = 0; column < values[row].length; column++) {
      if (values[row][column] !== null) states[key(row, column)] = 'settled'
    }
  }
  return states
}

/** 石樑上的原數列：從某個位置的某個狀態往回走，選到的數塗成被選中的顏色。 */
function picked(values: readonly number[], table: readonly (readonly (number | null)[])[], position: number, state: 0 | 1, now: number | null): StageProp {
  const tones: Partial<Record<number, BarTone>> = {}
  for (let i = position, at = state; i > 0; i--) {
    if (at === 1) tones[i - 1] = 'chosen'
    at = at === 1 ? 0 : table[0][i - 1]! >= table[1][i - 1]! ? 0 : 1
  }
  if (now !== null) tones[now] = 'current'
  return { kind: 'bars', items: values.map((value, i) => ({ text: `${value}`, high: value, note: `a${i + 1}`, ...(tones[i] && { tone: tones[i] }) })) }
}

export function fsmPickTable(values: number[]): VizModel {
  const run = recordLinearFsm(values)
  const table: (number | null)[][] = Array.from({ length: 2 }, () => Array<number | null>(values.length + 1).fill(null))
  table[0][0] = 0
  table[1][0] = 0
  const snap = (): (number | null)[][] => table.map((row) => row.slice())
  const frames: Frame[] = [{
    values: snap(),
    states: settled(table),
    caption: '<b>起点</b>：还没有考虑任何数，两个状态都填 0。',
    formula: 'dp[0][0]=dp[0][1]=0',
    prop: picked(values, table, 0, 0, null),
  }]
  for (const event of run.events) {
    const position = event.position
    table[0][position] = event.skip
    table[1][position] = event.pick
    {
      const states = settled(table)
      states[key(0, position - 1)] = event.skipFrom === 0 ? 'chosen' : 'source'
      states[key(1, position - 1)] = event.skipFrom === 1 ? 'chosen' : 'source'
      states[key(0, position)] = 'current'
      const arrows: Arrow[] = [
        { from: { r: 0, c: position - 1 }, to: { r: 0, c: position }, kind: event.skipFrom === 0 ? 'chosen' : 'source' },
        { from: { r: 1, c: position - 1 }, to: { r: 0, c: position }, kind: event.skipFrom === 1 ? 'chosen' : 'source' },
      ]
      frames.push({
        values: snap(),
        states,
        active: { r: 0, c: position },
        prop: picked(values, table, position, 0, null),
        arrows,
        caption: `位置 <b>${position}</b>，不选：上一个位置的两个状态 ${event.previousSkip} 与 ${event.previousPick} 取较大者 <b>${event.skip}</b>。`,
        formula: `dp[${position}][0]=\\max(${event.previousSkip},${event.previousPick})=${event.skip}`,
      })
    }
    {
      const states = settled(table)
      states[key(0, position - 1)] = 'chosen'
      states[key(1, position)] = 'current'
      const arrows: Arrow[] = [
        { from: { r: 0, c: position - 1 }, to: { r: 1, c: position }, kind: 'chosen' },
      ]
      frames.push({
        values: snap(),
        states,
        active: { r: 1, c: position },
        prop: picked(values, table, position, 1, position - 1),
        arrows,
        caption: `位置 <b>${position}</b>，选：只能从上一个位置的「不选」转来，加上 ${event.value} 得 <b>${event.pick}</b>。`,
        formula: `dp[${position}][1]=${event.previousSkip}+${event.value}=${event.pick}`,
      })
    }
  }
  const finalStates = settled(table)
  finalStates[key(run.result.finalState, values.length)] = 'chosen'
  finalStates[key(1 - run.result.finalState, values.length)] = 'source'
  frames.push({
    values: snap(),
    states: finalStates,
    caption: `最后一个位置的两个状态取较大者，答案是 <b>${run.result.value}</b>。`,
    formula: `\\text{ans}=\\max(dp[${values.length}][0],dp[${values.length}][1])=${run.result.value}`,
    prop: picked(values, table, values.length, run.result.finalState, null),
  })
  return {
    rows: 2,
    cols: values.length + 1,
    cell: 46,
    rowHeaderLabels: ['不选', '选'],
    colHeaderLabels: Array.from({ length: values.length + 1 }, (_, index) => index === 0 ? '起' : `a${index}`),
    frames,
  }
}

/** 股票的兩個狀態逐日更新：第 0 欄是開盤前，持有還不可能（表裡留空）。 */
export function stockTable(prices: number[], cooldown: boolean): VizModel {
  const { days, profit } = solveStockFsm(prices, cooldown)
  const known = (cash: number) => (cash < -1e8 ? null : cash)
  const cols = prices.length + 1
  const table: (number | null)[][] = [[0, ...days.map(({ cash }) => cash)], [null, ...days.map(({ hold }) => known(hold))]]
  const upTo = (r: number, c: number) => table.map((row, i) => row.map((value, k) => (k < c || (k === c && (i === 0 || r === 1)) ? value : null)))
  const show = (value: number | null) => (value === null ? '−∞' : `${value}`)

  /** 走到第 day 天、停在 state 的那條最好的路上，哪幾天買、哪幾天賣。 */
  const trades = (day: number, state: 0 | 1) => {
    const pairs: { buy: number; sell: number | null }[] = []
    let sell: number | null = null
    for (let i = day, at = state; i > 0;) {
      const { cashFrom, holdFrom } = days[i - 1]
      if (at === 0 && cashFrom === 'sell') {
        sell = i - 1
        at = 1
      } else if (at === 1 && holdFrom === 'buy') {
        pairs.unshift({ buy: i - 1, sell })
        sell = null
        at = 0
        // 帶冷卻時，買入接的是兩天前的空倉。
        i -= cooldown ? 2 : 1
        continue
      }
      // 同一天先賣再看持有：賣出接的是前一天的持有。
      i--
    }
    return pairs
  }
  const market = (day: number, state: 0 | 1): StageProp => {
    const pairs = trades(day, state)
    const mark = (i: number) => (pairs.some(({ buy }) => buy === i) ? '买' : pairs.some(({ sell }) => sell === i) ? '卖' : `${i + 1}`)
    return {
      kind: 'bars',
      items: prices.map((price, i) => ({
        text: `${price}`, high: price, note: mark(i),
        ...(i >= day ? { tone: 'ghost' as const } : mark(i) === '买' ? { tone: 'source' as const } : mark(i) === '卖' ? { tone: 'chosen' as const } : i === day - 1 ? { tone: 'current' as const } : {}),
      })),
      links: pairs.flatMap(({ buy, sell }) => (sell === null ? [] : [{ from: buy, to: sell, tone: 'chosen' as const }])),
    }
  }

  const frames: Frame[] = [{
    values: upTo(1, 0),
    states: settled(upTo(1, 0)),
    prop: market(0, 0),
    caption: '<b>开盘前</b>：手里没有股票，空仓是 <b>0</b>；还没买过，持有不可能，记作 <b>−∞</b>（表里留空）。',
    formula: 'cash_0=0,\\quad hold_0=-\\infty',
  }]
  days.forEach(({ price, cash, cashFrom, holdFrom }, i) => {
    const day = i + 1
    const [wasCash, wasHold] = [table[0][i]!, table[1][i]]
    const purse = cooldown ? Math.max(0, day - 2) : i
    const sold = cashFrom === 'sell'
    const bought = holdFrom === 'buy'
    const first = settled(upTo(0, day))
    first[key(0, i)] = sold ? 'source' : 'chosen'
    if (wasHold !== null) first[key(1, i)] = sold ? 'chosen' : 'source'
    first[key(0, day)] = 'current'
    frames.push({
      values: upTo(0, day),
      states: first,
      active: { r: 0, c: day },
      arrows: [
        { from: { r: 0, c: i }, to: { r: 0, c: day }, kind: sold ? 'source' : 'chosen' },
        ...(wasHold === null ? [] : [{ from: { r: 1, c: i }, to: { r: 0, c: day }, kind: sold ? 'chosen' as const : 'source' as const }]),
      ],
      prop: market(day, 0),
      caption: `第 <b>${day}</b> 天，股价 <b>${price}</b>，空仓：不动是 ${wasCash}，卖出是 ${show(wasHold)} + ${price}，取较大者 <b>${cash}</b>。`,
      formula: `cash_{${day}}=\\max(${wasCash},\\ ${wasHold === null ? '-\\infty' : wasHold}+${price})=${cash}`,
    })
    const hold = table[1][day]!
    const second = settled(upTo(1, day))
    if (wasHold !== null) second[key(1, i)] = bought ? 'source' : 'chosen'
    second[key(0, purse)] = bought ? 'chosen' : 'source'
    second[key(1, day)] = 'current'
    frames.push({
      values: upTo(1, day),
      states: second,
      active: { r: 1, c: day },
      arrows: [
        ...(wasHold === null ? [] : [{ from: { r: 1, c: i }, to: { r: 1, c: day }, kind: bought ? 'source' as const : 'chosen' as const }]),
        { from: { r: 0, c: purse }, to: { r: 1, c: day }, kind: bought ? 'chosen' : 'source' },
      ],
      prop: market(day, 1),
      caption: cooldown && day > 1
        ? `第 <b>${day}</b> 天，持有：不动是 ${show(wasHold)}；昨天若卖出，今天还不能买，所以买入要用<b>前天</b>的空仓，是 ${table[0][purse]} − ${price}。取较大者 <b>${hold}</b>。`
        : `第 <b>${day}</b> 天，持有：不动是 ${show(wasHold)}，用昨天的空仓买入是 ${table[0][purse]} − ${price}，取较大者 <b>${hold}</b>。`,
      formula: `hold_{${day}}=\\max(${wasHold === null ? '-\\infty' : wasHold},\\ ${table[0][purse]}-${price})=${hold}`,
    })
  })
  const states = settled(table)
  states[key(0, cols - 1)] = 'chosen'
  frames.push({
    values: table.map((row) => row.slice()),
    states,
    prop: market(prices.length, 0),
    caption: `最后手里还留着股票只会少赚，所以答案取<b>空仓</b>的 <b>${profit}</b>。`,
    formula: `\\text{ans}=cash_{${prices.length}}=${profit}`,
  })
  return {
    rows: 2,
    cols,
    cell: 46,
    rowHeaderLabels: ['空仓', '持有'],
    colHeaderLabels: Array.from({ length: cols }, (_, day) => (day === 0 ? '前' : `${day}`)),
    frames,
  }
}
