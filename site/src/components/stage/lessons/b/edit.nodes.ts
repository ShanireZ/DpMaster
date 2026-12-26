import { solveEditDistance } from '../../../../algorithms/edit-distance/index.ts'
import { editTrace } from '../../../demos/grid/editTrace.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode, StageSource } from '../../nodeKit.ts'

export const DATA = {
  source: 'horse',
  target: 'ros',
  /** 刪、插、改各一例；mark 是動到的那個字在自己那串裡的位置。 */
  operations: [
    { kind: 'del', name: '删', word: 'cart', mark: 2, put: '', result: 'cat' },
    { kind: 'ins', name: '插', word: 'cat', mark: 3, put: 's', result: 'cats' },
    { kind: 'sub', name: '改', word: 'cat', mark: 1, put: 'o', result: 'cot' },
  ],
  /** 帶權版的例子：空位代價 k，兩個數 A[i]、B[j]。 */
  weighted: { gap: 2, a: 5, b: 9 },
} as const

export const table = () => solveEditDistance(DATA.source, DATA.target).table
export const id = (r: number, c: number) => r * (DATA.target.length + 1) + c

/** 回溯經過的格子，以及走進每一格的那一步是什麼操作。 */
export function walk(): { r: number; c: number; op: 'keep' | 'del' | 'ins' | 'sub' | null }[] {
  let [r, c] = [0, 0]
  return [{ r, c, op: null }, ...editTrace(DATA.source, DATA.target).steps.map(({ op }) => {
    if (op !== 'ins') r++
    if (op !== 'del') c++
    return { r, c, op }
  })]
}

function top(): StageNode[] {
  const { source, target } = DATA
  const t = table()
  return t.flatMap((row, r) => row.map((value, c) => {
    const name = `dp[${r}][${c}]`
    if (r === 0 || c === 0) return node(name, value, r === 0 ? c === 0 ? '两边都是空串，不用改。' : `从空串开始，逐个插入 ${c} 个字。` : `目标是空串，逐个删掉 ${r} 个字。`, [`${name} = ${r + c}`])
    const same = source[r - 1] === target[c - 1]
    const costs = [t[r - 1][c] + 1, t[r][c - 1] + 1, t[r - 1][c - 1] + (same ? 0 : 1)]
    const sources: StageSource[] = [
      from(id(r - 1, c), `删 ${source[r - 1]}：${t[r - 1][c]} + 1`, costs[0] === value),
      from(id(r, c - 1), `插 ${target[c - 1]}：${t[r][c - 1]} + 1`, costs[1] === value),
      from(id(r - 1, c - 1), same ? `${source[r - 1]} 相同，免费：${t[r - 1][c - 1]}` : `${source[r - 1]} 改成 ${target[c - 1]}：${t[r - 1][c - 1]} + 1`, costs[2] === value),
    ]
    return node(name, value, `这个数是把 ${source.slice(0, r)} 变成 ${target.slice(0, c)} 最少要的步数。`, [same ? `${name} = min(删, 插, 相同)` : `${name} = min(删, 插, 改)`, `= min(${costs.join(', ')}) = ${value}`], sources)
  }))
}

function setup(): StageNode[] {
  return DATA.operations.flatMap(({ kind, name, word, mark, put, result }) => {
    const letters = word.split('').map((letter, i) => {
      const hit = i === mark
      return tagged(node(`${word} 的第 ${i + 1} 个字`, letter, hit ? kind === 'del' ? '这个字被删掉。' : `这个字换成 ${put}。` : '保持原样。'), letter, 'on', hit ? kind === 'del' ? 'invalid' : 'accent' : undefined)
    })
    const how = kind === 'del'
      ? `去掉 ${word[mark]}，${word} 变成 ${result}，记 1 步。`
      : kind === 'ins'
        ? `补上 ${put}，${word} 变成 ${result}，记 1 步。`
        : `${word[mark]} 换成 ${put}，${word} 变成 ${result}，记 1 步。`
    return [...letters, tagged(node(name, 1, how, [`${word} → ${result}，代价 1`]), kind === 'del' ? `删 ${word[mark]}` : `${name} ${put}`, 'right', kind === 'del' ? 'invalid' : kind === 'ins' ? 'chosen' : 'accent')]
  })
}

function transition(): StageNode[] {
  return [
    tagged(node('左上 dp[i−1][j−1]', undefined, '两个末位对在一起：相同就免费，不同就改一个字。', ['相同：dp[i−1][j−1]', '不同：dp[i−1][j−1] + 1']), '改 +1，同 +0', 'up', 'source'),
    tagged(node('上 dp[i−1][j]', undefined, '删掉 A[i]，剩下的已经能变成 B 的前 j 个。', ['dp[i−1][j] + 1']), '删 +1', 'up', 'invalid'),
    tagged(node('左 dp[i][j−1]', undefined, 'A 的前 i 个先变成 B 的前 j−1 个，再插入 B[j]。', ['dp[i][j−1] + 1']), '插 +1', 'down', 'chosen'),
    tagged(node('dp[i][j]', undefined, 'A 的前 i 个字变成 B 的前 j 个字，最少要的步数。', ['dp[i][j] = min(上 + 1, 左 + 1, 左上 + (相同 ? 0 : 1))'], [from(0, '改一个字，或相同免费'), from(1, '删掉 A[i]'), from(2, '插入 B[j]')]), '取最小', 'down', 'accent'),
  ]
}

export const costs = () => {
  const { gap, a, b } = DATA.weighted
  return [[1, 1, 1], [gap, gap, Math.abs(a - b)]]
}

function weighted(): StageNode[] {
  const { gap, a, b } = DATA.weighted
  const all = costs()
  return [
    ...['删', '插', '改'].map((name, k) => tagged(node(`普通版 · ${name}`, all[0][k], '不管动的是哪个字，都记 1 步。', [`${name} = 1`]), `${name} 1`, 'up')),
    ...['删', '插', '改'].map((name, k) => tagged(k < 2
      ? node(`带权版 · ${name}`, all[1][k], '一个字对着空位，记固定的代价 k。', [`${name} = k`, `例如 k = ${gap}`])
      : node('带权版 · 改', all[1][k], '两个字相差多少，就记多少。', ['改 = |A[i] − B[j]|', `例如 |${a} − ${b}| = ${all[1][k]}`]), k < 2 ? `${name} k` : '改 |A[i]−B[j]|', 'up', 'accent')),
    tagged(node('普通版', undefined, '编辑距离：每一步的代价都一样。'), '普通', 'left'),
    tagged(node('带权版', undefined, '同一张表、同样三个来源，只换掉每一步的代价。'), '带权', 'left', 'accent'),
  ]
}

export const NODES = { top, setup, transition, weighted }
