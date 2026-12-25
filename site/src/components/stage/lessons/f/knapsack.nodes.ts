import { buildRootedTree, solveTreeKnapsack, traceTreeKnapsack } from '../../../../algorithms/tree-dp/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  parent: [-1, 0, 0, 1, 1],
  /** 連向父親的枝上有幾個蘋果。 */
  apples: [0, 2, 5, 3, 4],
  keep: 3,
  /** 接通一個孩子：這一組分到 t 條邊，父親一共有 j 條。 */
  bridge: { j: 4, t: 3, w: 2 },
  /** 三棵先修樹，-1 是沒有先修課。 */
  forest: [-1, -1, -1, 0, 0, 2],
}

export function solve() {
  const { parent, apples, keep } = DATA
  const tree = buildRootedTree(parent, parent.map(() => 0))
  const result = solveTreeKnapsack(tree, apples, keep)
  // 子樹裡沒有那麼多條枝的格子不存在。
  const rows = result.dp.map((row, id) => row.slice(0, result.sizeEdges[id] + 1))
  return { tree, ...result, rows, ...traceTreeKnapsack(tree, apples, result, keep) }
}

function top(): StageNode[] {
  const { parent, apples, keep } = DATA
  const { rows, ans, kept, share } = solve()
  const branches = parent.flatMap((_, id) => (id === 0 ? [] : [id]))
  return [
    ...parent.map((_, id) => node(`节点 ${id + 1}`, share[id] === null ? undefined : `分到 ${share[id]} 条枝`, share[id] === null ? '通向它的枝被剪掉了。' : '它子树的小背包表，每种枝数各记一个最多苹果数。', [`f[${id + 1}] = [${rows[id].join(', ')}]`])),
    ...branches.map((id) => node(`枝 ${parent[id] + 1}–${id + 1}`, `${apples[id]} 个苹果`, kept.has(id) ? '留下。它上面的枝也都留着。' : '剪掉，省下一条名额。', [], [from(id, `节点 ${id + 1}`, kept.has(id))])),
    node('保留的枝', `${keep} 条`, '留哪几条，苹果最多。', [`${[...kept].map((id) => apples[id]).join(' + ')} = ${ans}`], branches.map((id) => from(parent.length + id - 1, `枝 ${parent[id] + 1}–${id + 1}`, kept.has(id)))),
  ]
}

function tables(): StageNode[] {
  const { parent } = DATA
  const { tree, rows, sizeEdges } = solve()
  return parent.map((_, id) => tagged(node(`f[${id + 1}]`, rows[id].join('、'), tree.children[id].length ? '孩子的表都算好，才轮到它合并。' : '叶子下面没有枝，只有 j = 0 一格。', [`子树 ${sizeEdges[id]} 条枝，j = 0 到 ${rows[id].length - 1}`], tree.children[id].map((child) => from(child, `f[${child + 1}]`))), `f[${id + 1}]：${rows[id].join(' ')}`, id === 0 ? 'up' : id === 1 ? 'left' : 'down', id === 0 ? 'accent' : tree.children[id].length ? 'source' : undefined))
}

function bridge(): StageNode[] {
  const { j, t, w } = DATA.bridge
  return [
    tagged(node('父亲 u', undefined, '手上一共 j 条边，要分给几个孩子。'), 'u', 'on', 'accent'),
    tagged(node('孩子 c', undefined, '想用它子树里的任何一条枝，得先接通它。'), 'c', 'on'),
    tagged(node('连 c 的边', '1 条', '分给 c 的 t 条里，第一条一定花在这里，同时拿到边权 w。', [`w = ${w}`], [from(0, 'u')]), '接通 1 条，得 w', 'up', 'chosen'),
    tagged(node('留给 c 子树', `${t - 1} 条`, '剩下的才轮到子树内部。', [`t − 1 = ${t} − 1 = ${t - 1}`], [from(2, '先接通', true)]), 'c 用 t − 1 条', 'down', 'source'),
    tagged(node('留给别的孩子', `${j - t} 条`, '前面的孩子已经合并好。', [`j − t = ${j} − ${t} = ${j - t}`]), '其余 j − t 条', 'down'),
  ]
}

function forest(): StageNode[] {
  const { forest: parent } = DATA
  const size = parent.length
  return [
    ...parent.map((up, id) => {
      const base = node(`课 ${id + 1}`, undefined, up < 0 ? '没有先修课，本来是一棵树的根，现在挂到虚根下面。' : '要先选它的先修课。', [], [from(up < 0 ? size : up, up < 0 ? '虚根 0' : `先修课 ${up + 1}`)])
      return tagged(base, String(id + 1), 'on')
    }),
    tagged(node('虚根 0', '0 学分', '一门不存在的课，把森林接成一棵树。它也占一个名额，所以容量要写 m + 1。'), '虚根 0，占 1 个名额', 'up', 'accent'),
  ]
}

export const NODES = { top, tables, bridge, forest }
