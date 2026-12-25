import { solveLinearFsm } from '../../../../algorithms/linear-fsm/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = { values: [2, 7, 9, 3, 1], short: [1, 2, 3, 1] }

export const run = (values: readonly number[] = DATA.values) => solveLinearFsm(values)
/** 從末列較大的狀態往回走，得到每個位置停在哪一條軌道上；0 是不選，1 是選。 */
export function route(values: readonly number[] = DATA.values): (0 | 1)[] {
  const { table, finalState } = run(values)
  const states: (0 | 1)[] = [finalState]
  for (let i = values.length; i > 0; i--) states.unshift(states[0] === 1 ? 0 : table[0][i - 1] >= table[1][i - 1] ? 0 : 1)
  return states
}

function top(): StageNode[] {
  const { values } = DATA
  const { table } = run()
  const n = values.length
  const states = route()
  const id = (state: number, i: number) => n + state * (n + 1) + i
  return [
    ...values.map((value, i) => node(`a[${i + 1}]`, value, states[i + 1] === 1 ? '选了它，左右两个就都不能选。' : '这一步没有选它。')),
    ...range(n + 1).map((i) => {
      const name = `dp[${i}][不选]`
      if (i === 0) return node(name, 0, '还没开始，和是 0。', [`${name} = 0`])
      const [skip, pick] = [table[0][i - 1], table[1][i - 1]]
      return node(name, table[0][i], '不选第 i 个：上一个选没选都可以接过来。', [`${name} = max(dp[${i - 1}][不选], dp[${i - 1}][选])`, `= max(${skip}, ${pick}) = ${table[0][i]}`], [from(id(0, i - 1), `上一个不选：${skip}`, skip >= pick), from(id(1, i - 1), `上一个选了：${pick}`, pick > skip)])
    }),
    ...range(n + 1).map((i) => {
      const name = `dp[${i}][选]`
      if (i === 0) return node(name, 0, '还没开始，和是 0。', [`${name} = 0`])
      return node(name, table[1][i], '选第 i 个：上一个必须没选，只有一条来路。', [`${name} = dp[${i - 1}][不选] + a[${i}]`, `= ${table[0][i - 1]} + ${values[i - 1]} = ${table[1][i]}`], [from(id(0, i - 1), `上一个不选：${table[0][i - 1]}`), from(i - 1, `a[${i}] = ${values[i - 1]}`)])
    }),
  ]
}

function setup(): StageNode[] {
  const { short } = DATA
  const states = route(short).slice(1)
  const picked = short.flatMap((_, i) => (states[i] === 1 ? [i] : []))
  return [
    ...short.map((value, i) => tagged(node(`a[${i + 1}]`, value, states[i] === 1 ? '被选中，铁链另一头的邻居就不能选。' : '和选中的数相邻，不能一起选。'), String(value), 'up', states[i] === 1 ? 'chosen' : undefined)),
    tagged(node('最大的和', run(short).value, '相邻的两个数互斥，隔开选才行。', [`${picked.map((i) => `a[${i + 1}]`).join(' + ')} = ${picked.map((i) => short[i]).join(' + ')} = ${run(short).value}`], picked.map((i) => from(i, `选 a[${i + 1}] = ${short[i]}`))), `${picked.map((i) => short[i]).join(' + ')} = ${run(short).value}`, 'up', 'accent'),
  ]
}

function transition(): StageNode[] {
  return [
    tagged(node('dp[i−1][不选]', undefined, '上一个位置没选，往后选或不选都行。'), 'i−1 不选', 'up', 'chosen'),
    tagged(node('dp[i−1][选]', undefined, '上一个位置选了，这一个就只能不选。'), 'i−1 选', 'down', 'source'),
    tagged(node('dp[i][不选]', undefined, '两条来路都通，取较大的。', ['dp[i][不选] = max(dp[i−1][不选], dp[i−1][选])'], [from(0, '上一个不选'), from(1, '上一个选了')]), 'i 不选：取大', 'up', 'accent'),
    tagged(node('dp[i][选]', undefined, '只有一条来路：上一个必须没选。', ['dp[i][选] = dp[i−1][不选] + a[i]'], [from(0, '上一个不选，再加 a[i]')]), 'i 选：+ a[i]', 'down', 'accent'),
    tagged(node('选了再选', undefined, '相邻的两个不能都选，这座桥是断的。'), '不能连着选', 'down', 'invalid'),
  ]
}

function stock(): StageNode[] {
  return [
    tagged(node('空仓 cash', undefined, '手里没有股票时，最多有多少现金。', ['cash = max(cash, hold + price)'], [from(4, '昨天就空仓，不动'), from(3, '今天卖出，收进股价')]), '空仓 cash', 'on', 'accent'),
    tagged(node('持有 hold', undefined, '手里握着一股时，最多有多少现金。', ['hold = max(hold, cash − price)'], [from(5, '昨天就持有，不动'), from(2, '今天买入，付出股价')]), '持有 hold', 'on', 'accent'),
    tagged(node('买入', undefined, '从空仓走到持有，付出当天的股价。', ['hold = cash − price'], [from(0, '先要空仓', false)]), '买入 −price', 'up', 'invalid'),
    tagged(node('卖出', undefined, '从持有走回空仓，收进当天的股价。带冷却时，要在空仓多停一天才能再买。', ['cash = hold + price'], [from(1, '先要持有', false)]), '卖出 +price', 'down', 'chosen'),
    tagged(node('继续空仓', undefined, '今天什么都不做，现金不变。', ['cash = cash'], [from(0, '昨天的空仓', false)]), '不动', 'up'),
    tagged(node('继续持有', undefined, '今天什么都不做，股票还在手里。', ['hold = hold'], [from(1, '昨天的持有', false)]), '不动', 'up'),
  ]
}

export const NODES = { top, setup, transition, stock }
