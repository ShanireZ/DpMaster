import { solveLis } from '../../../../algorithms/lis/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  values: [2, 1, 5, 3, 6, 4, 8, 9, 7],
  /** 文章標出的那一條：1→3→6→8→9。 */
  chain: [1, 3, 4, 6, 7],
  /** 決策圖：左邊三個數各自的 dp，眼前是 9。 */
  before: [{ value: 3, length: 2 }, { value: 6, length: 3 }, { value: 4, length: 3 }],
  now: 9,
  /** 兩種動作各一例。 */
  append: { tails: [1, 3, 4], x: 8 },
  replace: { tails: [1, 3, 6], x: 4 },
}

export const run = () => solveLis(DATA.values)
export const best = () => Math.max(...DATA.before.map(({ length }) => length))
/** 第一個不小於 x 的位置；都比 x 小就接在最後。 */
export const slot = ({ tails, x }: { tails: readonly number[]; x: number }) => {
  const hit = tails.findIndex((value) => value >= x)
  return hit < 0 ? tails.length : hit
}

function top(): StageNode[] {
  const { values } = DATA
  const { lengths, previous, indices } = run()
  const n = values.length
  return [
    ...values.map((value, i) => node(`a[${i + 1}]`, value, indices.includes(i) ? '被选进这条最长的上升链。' : '没有选进这一条。')),
    ...values.map((value, i) => {
      const j = previous[i]
      const lower = range(i).filter((k) => values[k] < value)
      const name = `dp[${i + 1}]`
      return node(name, lengths[i], j < 0 ? '左边没有更小的数，自己单独成一条。' : `接在左边比 ${value} 小、而且链最长的那个数后面。`,
        j < 0 ? [`${name} = 1`] : [`${name} = max(dp[j]) + 1`, `= max(${lower.map((k) => lengths[k]).join(', ')}) + 1 = ${lengths[i]}`],
        [from(i, `a[${i + 1}] = ${value}`), ...lower.map((k) => from(n + k, `a[${k + 1}] = ${values[k]}，dp = ${lengths[k]}`, k === j))])
    }),
  ]
}

function setup(): StageNode[] {
  const { values, chain } = DATA
  return [
    ...values.map((value, i) => {
      const at = chain.indexOf(i)
      return tagged(node(`a[${i + 1}]`, value, at >= 0 ? `链上的第 ${at + 1} 个，比前一个大。` : '跳过它，后面的数照样能接上。', [], at > 0 ? [from(chain[at - 1], `前一个是 ${values[chain[at - 1]]}`)] : []), String(value), 'up', at >= 0 ? 'chosen' : undefined)
    }),
    tagged(node('最长上升子序列', chain.length, '不必相邻，只要下标往右、数值往上。', [chain.map((i) => values[i]).join(' < ')], chain.map((i) => from(i, `a[${i + 1}] = ${values[i]}`))), `长度 ${chain.length}`, 'up', 'accent'),
  ]
}

function decision(): StageNode[] {
  const { before, now } = DATA
  const most = best()
  const first = before.findIndex(({ length }) => length === most)
  return [
    ...before.map(({ value, length }, i) => tagged(node(`结尾是 ${value}`, length, `以 ${value} 结尾的最长链有 ${length} 个数，石片有几层就有多长。`, [`${value} < ${now}，可以接`]), `${value}：dp=${length}`, 'up', i === first ? 'chosen' : 'source')),
    tagged(node(`结尾是 ${now}`, most + 1, `左边比 ${now} 小的数都能接，挑链最长的那个，再加上自己。并列时任选一个。`, [
      'dp[i] = max(dp[j]) + 1',
      `= max(${before.map(({ length }) => length).join(', ')}) + 1 = ${most + 1}`,
    ], before.map(({ value, length }, i) => from(i, `结尾是 ${value}：${length}`, i === first))), `${now}：${most}+1=${most + 1}`, 'up', 'accent'),
  ]
}

function patience(): StageNode[] {
  const { append, replace } = DATA
  const hit = slot(replace)
  return [
    ...append.tails.map((value, k) => tagged(node(`tails[${k + 1}]`, value, `长度为 ${k + 1} 的上升链，最小的结尾。`), String(value))),
    tagged(node('追加', append.x, `${append.x} 比末尾的 ${append.tails.at(-1)} 大，接在最后，长度加一。`, [`${append.x} > ${append.tails.at(-1)}`, `长度 ${append.tails.length} + 1 = ${append.tails.length + 1}`], [from(append.tails.length - 1, `末尾是 ${append.tails.at(-1)}`)]), `追加 ${append.x}`, 'up', 'chosen'),
    ...replace.tails.map((value, k) => tagged(node(`tails[${k + 1}]`, value, k === hit ? `第一个不小于 ${replace.x} 的位置，被换下来。` : `长度为 ${k + 1} 的上升链，最小的结尾。`), String(value), 'on', k === hit ? 'invalid' : undefined)),
    tagged(node('替换', replace.x, `${replace.x} 换掉 ${replace.tails[hit]}：总长度不变，这一格的结尾更小，后面更容易接。`, [`第一个 ≥ ${replace.x} 的是 ${replace.tails[hit]}`, `tails[${hit + 1}] = ${replace.x}`], [from(append.tails.length + 1 + hit, `换下 ${replace.tails[hit]}`)]), `换成 ${replace.x}`, 'up', 'accent'),
  ]
}

export const NODES = { top, setup, decision, patience }
