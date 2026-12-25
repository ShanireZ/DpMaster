import { solveIntegerPartition, solveStairCount } from '../../../../algorithms/linear-count/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  stairs: 6,
  /** 圖說的那一格：把 5 拆成不超過 3 的數。 */
  total: 5,
  largest: 3,
}

export const counts = () => solveStairCount(DATA.stairs).counts
export const splits = () => solveIntegerPartition(DATA.total).table.map((row) => row.slice(0, DATA.largest + 1))
export const cell = (i: number, j: number) => i * (DATA.largest + 1) + j

const stair = (i: number): StageNode => {
  const f = counts()
  return i < 2
    ? node(`f[${i}]`, f[i], i === 0 ? '站在地面不动，也算一种走法。' : '只有跨一级这一种走法。', [`f[${i}] = 1`])
    : node(`f[${i}]`, f[i], '最后一步跨一级或跨两级，两边的走法数相加。', [`f[${i}] = f[${i - 1}] + f[${i - 2}]`, `= ${f[i - 1]} + ${f[i - 2]} = ${f[i]}`], [from(i - 1, `从第 ${i - 1} 级跨一级：${f[i - 1]} 种`), from(i - 2, `从第 ${i - 2} 级跨两级：${f[i - 2]} 种`)])
}

const top = (): StageNode[] => counts().map((_, i) => stair(i))

function stairs(): StageNode[] {
  const f = counts()
  return f.map((value, i) => tagged(stair(i), i === f.length - 1 ? `${f[i - 1]} + ${f[i - 2]} = ${value}` : String(value), 'up', i === f.length - 1 ? 'accent' : i >= f.length - 3 ? 'chosen' : undefined))
}

function swap(): StageNode[] {
  return [
    tagged(node('最优 DP 的地基', 0, '什么都没选，价值是 0。', ['f[0] = 0']), 'f[0] = 0', 'up'),
    tagged(node('取最大', undefined, '几条来路里只留最好的一条。', ['f[i] = max(来路)'], [from(0, '从 0 开始累加')]), 'max', 'up'),
    tagged(node('最大价值', undefined, '最后得到一个最好的值。', [], [from(1, '每一步都取最大')]), '最大价值', 'up'),
    tagged(node('计数 DP 的地基', 1, '什么都不做也是一种方案，所以从 1 开始。', ['f[0] = 1']), 'f[0] = 1', 'up', 'chosen'),
    tagged(node('相加', undefined, '每条来路都是不同的方案，全部加起来。', ['f[i] = 来路之和'], [from(3, '从 1 开始累加')]), '+', 'up', 'chosen'),
    tagged(node('方案数', undefined, '最后得到一共有几种。', [], [from(4, '每一步都相加')]), '方案数', 'up', 'accent'),
  ]
}

function partition(): StageNode[] {
  const { total, largest } = DATA
  const t = splits()
  return t.flatMap((row, i) => row.map((value, j) => {
    const name = `dp[${i}][${j}]`
    const base = i === 0 || j === 0
      ? node(name, value, i === 0 ? '什么都不剩，正好拆完，算一种。' : '还有剩，却没有数可用，一种也没有。', [`${name} = ${value}`])
      : node(name, value, `把 ${i} 拆成不超过 ${j} 的数，有几种拆法。`, i >= j ? [`${name} = dp[${i}][${j - 1}] + dp[${i - j}][${j}]`, `= ${t[i][j - 1]} + ${t[i - j][j]} = ${value}`] : [`${name} = dp[${i}][${j - 1}] = ${value}`], [
        from(cell(i, j - 1), `完全不用 ${j}：${t[i][j - 1]} 种`),
        ...(i >= j ? [from(cell(i - j, j), `先用一个 ${j}，剩 ${i - j}：${t[i - j][j]} 种`)] : []),
      ])
    if (i === total && j === largest) return tagged(base, `${t[i][j - 1]} + ${t[i - j][j]} = ${value}`, 'right', 'accent')
    if (i === total && j === largest - 1) return tagged(base, `不用 ${largest}：${value}`, 'down', 'chosen')
    if (i === total - largest && j === largest) return tagged(base, `用 ${largest}：${value}`, 'right', 'chosen')
    return base
  }))
}

export const NODES = { top, swap, stairs, partition }
