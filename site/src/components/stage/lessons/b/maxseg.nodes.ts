import { solveMaxSubarray, solveMinSubarray } from '../../../../algorithms/max-subarray/index.ts'
import { add, from, node, sum, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  /** 頁首：中途歸零重來一次，看得到「接續」和「另起」兩種結果。 */
  long: [3, -5, 4, -1, 5, -3, 2],
  values: [-2, 11, -4, 13, -5, -2],
  ring: [2, -1, 2, -1, 2],
  /** 挖掉哪一個；兩個 −1 一樣小，圖裡挖後一個。 */
  hole: 3,
  /** 決策圖的例子：前面攢下 7，眼前是 13。 */
  branch: { before: 7, own: 13 },
}

export const run = (values: readonly number[] = DATA.long) => solveMaxSubarray(values)
export function wrap() {
  const total = sum(DATA.ring)
  const least = solveMinSubarray(DATA.ring).sum
  return { total, least, plain: solveMaxSubarray(DATA.ring).sum, best: total - least }
}
const minus = (value: number) => (value < 0 ? `(${value})` : String(value))

function top(): StageNode[] {
  const { sums, starts, start, end } = run()
  const { long } = DATA
  const n = long.length
  return [
    ...long.map((value, i) => node(`a[${i + 1}]`, value, i >= start! && i <= end! ? '落在和最大的那一段里。' : value < 0 ? '负数，往下垂。' : '正数，往上长。')),
    ...long.map((value, i) => {
      const extend = i > 0 && starts[i] !== i
      return node(`dp[${i + 1}]`, sums[i], i === 0 ? '第一个数只能自己成一段。' : extend ? '前面攒下的是正的，接上去更大。' : '前面攒下的是负的，不如从这里另起一段。', i === 0 ? [`dp[1] = ${value}`] : [
        `dp[${i + 1}] = max(dp[${i}] + a[${i + 1}], a[${i + 1}])`,
        `= max(${sums[i - 1]} + ${minus(value)}, ${value}) = ${sums[i]}`,
      ], [from(i, `a[${i + 1}] = ${value}`, !extend), ...(i > 0 ? [from(n + i - 1, `接在 dp[${i}] = ${sums[i - 1]} 后面`, extend)] : [])])
    }),
  ]
}

function setup(): StageNode[] {
  const { values } = DATA
  const { start, end, sum: best } = run(values)
  const inside = values.slice(start!, end! + 1)
  return [
    ...values.map((value, i) => {
      const on = i >= start! && i <= end!
      return tagged(node(`a[${i + 1}]`, value, on ? value < 0 ? '虽是负数，但它把两侧的大正数连了起来。' : '在最大子段里。' : '接进来只会让和变小。'), String(value), value < 0 ? 'down' : 'up', on ? 'chosen' : undefined)
    }),
    tagged(node('最大子段', best, '连续的一段，和最大。', [`${add(inside)} = ${best}`], inside.map((value, k) => from(start! + k, `a[${start! + k + 1}] = ${value}`))), `和 = ${best}`, 'down', 'accent'),
  ]
}

function decision(): StageNode[] {
  const { before, own } = DATA.branch
  return [
    tagged(node('dp[i−1]', before, '以前一个数结尾的最大和，已经算好。'), `dp[i−1] = ${before}`, 'up', 'chosen'),
    tagged(node('a[i]', own, '眼前这个数，两条路都要它。'), `a[i] = ${own}`, 'up'),
    tagged(node('接在前一段后面', before + own, '前面攒下的是正的，接上去更大。', ['dp[i−1] + a[i]', `${before} + ${own} = ${before + own}`], [from(0, `dp[i−1] = ${before}`), from(1, `a[i] = ${own}`)]), `接上：${before + own}`, 'down', 'chosen'),
    tagged(node('自己另起一段', own, '丢掉前面，只留眼前这个数。', [`a[i] = ${own}`], [from(1, `a[i] = ${own}`)]), `另起：${own}`, 'down'),
    tagged(node('dp[i]', Math.max(before + own, own), '两条路取大的。', ['dp[i] = max(dp[i−1] + a[i], a[i])', `= max(${before} + ${own}, ${own}) = ${Math.max(before + own, own)}`], [from(2, `接上：${before + own}`), from(3, `另起：${own}`, false)]), 'dp[i] 取大', 'up', 'accent'),
  ]
}

function ring(): StageNode[] {
  const { ring: values, hole } = DATA
  const { total, least, plain, best } = wrap()
  return [
    ...values.map((value, i) => tagged(node(`a[${i + 1}]`, value, i === hole ? '最小的一段，挖掉它。' : '留在绕过首尾的那一段里。'), String(value), 'on', i === hole ? 'invalid' : 'chosen')),
    tagged(node('整圈的和', total, '所有数加起来。', [`${add(values)} = ${total}`], values.map((value, i) => from(i, `a[${i + 1}] = ${value}`))), `整圈 = ${total}`, 'down'),
    tagged(node('最小子段', least, '把 max 换成 min 再扫一遍，就能求出来。', [`minSeg = ${least}`], [from(hole, `a[${hole + 1}] = ${values[hole]}`)]), `minSeg = ${least}`, 'down', 'invalid'),
    tagged(node('绕首尾的最大段', best, `比不绕圈的 ${plain} 更大。`, ['total − minSeg', `${total} − ${minus(least)} = ${best}`], [from(values.length, `整圈 = ${total}`), from(values.length + 1, `minSeg = ${least}`)]), `${total} − (${least}) = ${best}`, 'up', 'accent'),
  ]
}

export const NODES = { top, setup, decision, ring }
