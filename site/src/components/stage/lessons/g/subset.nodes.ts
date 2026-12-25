import { solveBitmaskSubsets } from '../../../../algorithms/bitmask-subset/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  source: 0b1011,
  /** 排列計數的插圖：數字 1、2、3 排成的數，看它除以 4 的餘數。 */
  digits: [1, 2, 3],
  mod: 4,
  used: 0b011,
  add: 2,
}
export const WIDTH = 4
export const binary = (mask: number, width = WIDTH) => mask.toString(2).padStart(width, '0')
export const subsets = () => solveBitmaskSubsets(DATA.source).subsets

/** dp[mask][r]：用掉 mask 裡的數字、餘數為 r 的排法數。 */
export function remainders(): number[][] {
  const { digits, mod } = DATA
  const dp = range(1 << digits.length).map(() => range(mod).map(() => 0))
  dp[0][0] = 1
  dp.forEach((row, mask) => row.forEach((ways, r) => digits.forEach((digit, i) => {
    if (ways > 0 && !((mask >> i) & 1)) dp[mask | (1 << i)][(r * 10 + digit) % mod] += ways
  })))
  return dp
}
/** 從 used 加上 add 這個數字：每個有值的餘數落到哪裡。 */
export const landing = () => {
  const { digits, mod, used, add } = DATA
  return remainders()[used].flatMap((ways, r) => (ways > 0 ? [{ r, ways, to: (r * 10 + digits[add]) % mod }] : []))
}

function top(): StageNode[] {
  const list = subsets()
  return list.map((mask, i) => node(`第 ${i + 1} 个子集`, binary(mask), i === 0 ? '从 S 自己开始。' : '减 1 再与 S 按位与，跳过不属于 S 的位。', i === 0 ? [`T = S = ${binary(mask)}`] : [`(${binary(list[i - 1])} − 1) & ${binary(DATA.source)} = ${binary(mask)}`], i === 0 ? [] : [from(i - 1, binary(list[i - 1]))]))
}

function hops(): StageNode[] {
  const list = subsets()
  return list.map((mask, i) => tagged(node(binary(mask), mask, i === 0 ? '最大的子集是 S 自己。' : list[i - 1] - mask > 1 ? '中间几个数含有 S 没有的位，一步跨过。' : '正好小 1。', i === 0 ? [] : [`(${list[i - 1]} − 1) & ${DATA.source} = ${mask}`], i === 0 ? [] : [from(i - 1, binary(list[i - 1]))]), binary(mask), 'down', i === 0 ? 'accent' : 'source'))
}

function mother(): StageNode[] {
  return range(WIDTH).map((k) => {
    const bit = WIDTH - 1 - k
    const on = (DATA.source >> bit) & 1
    return tagged(node(`第 ${bit} 位`, on ? '0 或 1' : '只能是 0', on ? '在 S 里，子集可以要，也可以不要。' : '不在 S 里，任何子集这一位都是 0。'), on ? `位 ${bit}：可选` : `位 ${bit}：锁住`, 'down', on ? 'chosen' : 'invalid')
  })
}

function remainder(): StageNode[] {
  const { digits, mod, used, add } = DATA
  const dp = remainders()
  const next = used | (1 << add)
  const width = digits.length
  return [
    tagged(node(`用过 ${binary(used, width)}`, `数字 ${digits.filter((_, i) => (used >> i) & 1).join('、')}`, '主维：哪些数字已经排进去。'), `mask ${binary(used, width)}`, 'down', 'source'),
    ...range(mod).map((r) => tagged(node(`余数 ${r}`, `${dp[used][r]} 种`, '附加维：拼到现在的数除以 4 余几。', [`dp[${binary(used, width)}][${r}] = ${dp[used][r]}`], [from(0, binary(used, width))]), `余${r}`, 'down')),
    tagged(node(`用过 ${binary(next, width)}`, '全部', `再接上数字 ${digits[add]}。`, [], [from(0, binary(used, width))]), `mask ${binary(next, width)}`, 'up', 'chosen'),
    ...range(mod).map((r) => {
      const sources = landing().filter(({ to }) => to === r)
      return tagged(node(`余数 ${r}`, `${dp[next][r]} 种`, r === 0 ? '余数 0 就是能整除。' : `除以 ${mod} 余 ${r}。`, [...sources.map((one) => `(${one.r}×10 + ${digits[add]}) mod ${mod} = ${r}`), `dp[${binary(next, width)}][${r}] = ${dp[next][r]}`], sources.map((one) => from(1 + one.r, `余 ${one.r} 的 ${one.ways} 种`))), `${dp[next][r]}`, 'up', sources.length > 0 ? 'chosen' : undefined)
    }),
  ]
}

export const NODES = { top, hops, mother, remainder }
