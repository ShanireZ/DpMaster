import { multiplePackCounts, splitMultipleItems } from '../../../../algorithms/knapsack-multiple/internal.ts'
import { add, from, node, range, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  items: [{ w: 2, v: 3, m: 3 }, { w: 3, v: 5, m: 2 }],
  capacity: 10,
  /** 示範拆包的件數上限。 */
  limit: 13,
  /** 逐件與打包的對照。 */
  pair: [7, 15],
}

export const packs = (m: number) => splitMultipleItems([{ w: 1, v: 1, m }]).map(({ cnt }) => cnt)

/** 湊出 k 件用到哪幾包：從最大的包開始拿。 */
export function cover(sizes: readonly number[], k: number): number[] {
  const used: number[] = []
  let rest = k
  // 餘數包可能比前一包小，所以先試它，剩下的一定能用 1、2、4… 湊。
  const powers = sizes.slice(0, -1)
  if (rest > sum(powers)) {
    used.push(sizes.length - 1)
    rest -= sizes.at(-1)!
  }
  for (let i = powers.length - 1; i >= 0; i--) if (powers[i] <= rest) {
    used.push(i)
    rest -= powers[i]
  }
  return used.toSorted((a, b) => a - b)
}

const isRemainder = (sizes: readonly number[], i: number) => i > 0 && sizes[i] !== sizes[i - 1] * 2
const packName = (sizes: readonly number[], i: number) => (isRemainder(sizes, i) ? `余 ${sizes[i]}` : `${sizes[i]}`)
const packMeaning = (sizes: readonly number[], i: number) => (isRemainder(sizes, i)
  ? '减去前面的 1、2、4… 之后剩下的件数，单独捆成一包。'
  : `${sizes[i]} 件捆成一包，当成一件普通的 01 物品：要么整包拿，要么不拿。`)

function top(): StageNode[] {
  const { limit } = DATA
  const sizes = packs(limit)
  return [
    ...sizes.map((size, i) => node(`${packName(sizes, i)} 件一包`, size, packMeaning(sizes, i), i === sizes.length - 1
      ? [`${limit} − ${add(sizes.slice(0, -1)).replaceAll('+', '−')} = ${size}`]
      : [], [from(sizes.length, `从 ${limit} 件里拿出 ${size} 件`)])),
    node(`${limit} 件原物`, limit, `摊开就是 ${limit} 件 01 物品。捆成 ${sizes.length} 包以后，任选几包相加仍能凑出 0 到 ${limit} 的每一个件数。`, [`${add(sizes)} = ${limit}`]),
  ]
}

function setup(): StageNode[] {
  const { items, capacity } = DATA
  return [
    ...items.map(({ w, v, m }, i) => tagged(node(`物品 ${i + 1}`, `×${m}`, `只有 ${m} 件，拿完就没有了。`, [`w = ${w}`, `v = ${v}`, `全拿：${m} × ${v} = ${m * v}`]), `w=${w} v=${v} ×${m}`, 'up')),
    tagged(node('背包', `容量 ${capacity}`, '既受容量限制，也受每种物品的件数限制。', [`Σ w ≤ ${capacity}`]), `容量 W=${capacity}`, 'up', 'accent'),
  ]
}

function split(): StageNode[] {
  const { limit } = DATA
  const sizes = packs(limit)
  return [
    ...sizes.map((size, i) => tagged(node(`${packName(sizes, i)} 件一包`, size, packMeaning(sizes, i), [`前 ${i + 1} 包合计 ${sum(sizes.slice(0, i + 1))} 件`]), packName(sizes, i), 'up', i === sizes.length - 1 ? 'source' : 'accent')),
    ...range(limit + 1).map((k) => {
      const used = cover(sizes, k)
      return tagged(node(`取 ${k} 件`, k, k === 0 ? '一包都不拿。' : `拿 ${used.length} 包正好凑成。`, k === 0 ? [] : [`${add(used.map((i) => sizes[i]))} = ${k}`], used.map((i) => from(i, `${packName(sizes, i)} 件一包`))), String(k))
    }),
  ]
}

export const pairCounts = () => multiplePackCounts(DATA.pair.map((m) => ({ w: 1, v: 1, m })))

function naive(): StageNode[] {
  const { pair } = DATA
  const counts = pairCounts()
  const own = pair.map(packs)
  return [
    tagged(node('逐件摊开', counts.naive, '每一件都单独做一轮 01 逆推。', [`${add(pair)} = ${counts.naive}`]), `逐件：${counts.naive} 轮`, 'up'),
    tagged(node('二进制打包', counts.binary, '总长度一样，块数少得多：每一包只做一轮 01 逆推。', [`${add(own.map((sizes) => sizes.length))} = ${counts.binary}`]), `打包：${counts.binary} 轮`, 'up', 'chosen'),
    ...own.flatMap((sizes, k) => sizes.map((size, i) => tagged(node(`第 ${k + 1} 种的 ${packName(sizes, i)} 件包`, size, packMeaning(sizes, i), [`第 ${k + 1} 种一共 ${pair[k]} 件`]), String(size)))),
  ]
}

export const NODES = { top, setup, split, naive }
