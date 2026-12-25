import { solveBitmaskCover } from '../../../../algorithms/bitmask-cover/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  /** 課文的例子：4 個元素，A、B、C 三個選擇。 */
  choices: [{ cover: 0b0011, cost: 2 }, { cover: 0b1100, cost: 2 }, { cover: 0b1111, cost: 5 }],
  /** 五個元素的插圖：A 與 C 合起來正好是全集。 */
  masks: [0b00111, 0b01110, 0b11000],
  picks: [0, 2],
}
export const letter = (i: number) => String.fromCharCode(65 + i)
export const binary = (mask: number, width: number) => mask.toString(2).padStart(width, '0')
export const members = (mask: number) => range(8).filter((i) => (mask >> i) & 1)

function top(): StageNode[] {
  const { choices } = DATA
  const { cost, table } = solveBitmaskCover(4, choices)
  return [
    ...choices.map(({ cover, cost: price }, i) => node(`选择 ${letter(i)}`, `代价 ${price}`, `盖住元素 ${members(cover).join('、')}。`, [`c = ${binary(cover, 4)}`])),
    ...range(4).map((k) => {
      const i = 3 - k
      const by = choices.findIndex(({ cover }) => (cover >> i) & 1)
      return node(`元素 ${i}`, '盖住了', `由选择 ${letter(by)} 盖住。`, [], [from(by, `选择 ${letter(by)}`)])
    }),
    node('最小代价', cost, '拼起来的 A、B 比一次全包的 C 便宜。', [`dp[1111] = min(${choices[2].cost}, dp[0011] + ${choices[1].cost}) = min(${choices[2].cost}, ${table[3] + choices[1].cost}) = ${cost}`], [from(0, `A 代价 ${choices[0].cost}`), from(1, `B 代价 ${choices[1].cost}`), from(2, `C 代价 ${choices[2].cost}`, false)]),
  ]
}

function masks(): StageNode[] {
  const { masks: sets, picks } = DATA
  const total = picks.reduce((mask, i) => mask | sets[i], 0)
  return [
    ...sets.map((mask, i) => tagged(node(`选择 ${letter(i)}`, binary(mask, 5), `盖住元素 ${members(mask).join('、')}。`), `${letter(i)} = ${binary(mask, 5)}`, i === 2 ? 'right' : 'left', picks.includes(i) ? 'source' : undefined)),
    tagged(node('按位或', binary(total, 5), '同一位上只要有一个 1，结果就是 1。', [`${picks.map((i) => binary(sets[i], 5)).join(' | ')} = ${binary(total, 5)}`], picks.map((i) => from(i, `${letter(i)} = ${binary(sets[i], 5)}`))), `A | C = ${binary(total, 5)}`, 'down', 'chosen'),
  ]
}

/** 從空集出發，按一次位或就往上走一階。 */
export function climb(): number[] {
  const { masks: sets, picks } = DATA
  return picks.reduce((path, i) => [...path, path.at(-1)! | sets[i]], [0])
}
function full(): StageNode[] {
  const { picks } = DATA
  const path = climb()
  return path.map((mask, i) => tagged(
    node(`S = ${binary(mask, 5)}`, i === 0 ? '起点' : i === path.length - 1 ? '目标' : '半路', i === 0 ? 'dp[0] = 0，什么都没盖。' : i === path.length - 1 ? '五位全是 1，盖满了。答案就读这一格。' : '还差几位没盖到。', i === 0 ? [] : [`${binary(path[i - 1], 5)} | ${binary(DATA.masks[picks[i - 1]], 5)} = ${binary(mask, 5)}`], i === 0 ? [] : [from(i - 1, binary(path[i - 1], 5))]),
    i === 0 ? `dp[${binary(mask, 5)}] = 0` : i === path.length - 1 ? `(1<<5) − 1 = ${binary(mask, 5)}` : binary(mask, 5),
    i === 0 ? 'down' : i === path.length - 1 ? 'up' : 'down',
    i === path.length - 1 ? 'chosen' : i === 0 ? undefined : 'source',
  ))
}

function choice(): StageNode[] {
  const { cover, cost } = DATA.choices[0]
  return [
    ...range(4).map((k) => {
      const i = 3 - k
      const on = (cover >> i) & 1
      return tagged(node(`元素 ${i}`, on, on ? '选择 A 盖得到。' : '选择 A 管不到。', [], on ? [from(4, '选择 A')] : []), `位 ${i}：${on}`, 'down', on ? 'chosen' : undefined)
    }),
    tagged(node('选择 A', `代价 ${cost}`, '它盖到哪些元素，就把哪几位写成 1。', [`c = ${binary(cover, 4)}`]), `选择 A，代价 ${cost}`, 'up', 'accent'),
  ]
}

export const NODES = { top, masks, full, choice }
