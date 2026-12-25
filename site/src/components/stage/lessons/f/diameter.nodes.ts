import { buildRerootTree, solveRerootEccentricity, solveRerootInOut } from '../../../../algorithms/reroot/index.ts'
import { buildRootedTree, solveTreeMaxSubtreeChain, traceTreeChain } from '../../../../algorithms/tree-dp/index.ts'
import { add, from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  parent: [-1, 0, 0, 1, 1, 2],
  weight: [2, 3, 4, 5, 1, 6],
  /** 屋脊下三條孩子鏈，長 3、2、1。 */
  ridge: [-1, 0, 1, 2, 0, 4, 0],
  /** 孩子依序回報的向下鏈。 */
  arrive: [2, 4, 3],
  /** 重心 1 帶著 3、2、1 個點的三塊。 */
  balance: [-1, 0, 1, 1, 0, 4, 0],
}

export function solve() {
  const tree = buildRootedTree(DATA.parent, DATA.weight)
  const result = solveTreeMaxSubtreeChain(tree)
  return { tree, ...result, path: traceTreeChain(tree, result) }
}
const edges = (parent: readonly number[]) => parent.flatMap((u, v) => (u < 0 ? [] : [{ u, v }]))
export function arms() {
  const tree = buildRerootTree(DATA.ridge.length, edges(DATA.ridge))
  const { down1 } = solveRerootEccentricity(tree)
  return tree.children[0].map((child) => down1[child] + 1).sort((a, b) => b - a)
}
export function pieces() {
  const { balance: parent } = DATA
  const tree = buildRerootTree(parent.length, edges(parent))
  const { sz, n } = solveRerootInOut(tree)
  /** 刪掉 id 後最大的一塊有幾個點。 */
  const worst = parent.map((_, id) => Math.max(n - sz[id], ...tree.children[id].map((child) => sz[child])))
  return { tree, sz, n, worst, center: worst.indexOf(Math.min(...worst)) }
}

function top(): StageNode[] {
  const { parent, weight } = DATA
  const { tree, down, through, path, diameter, argThrough } = solve()
  return [
    ...parent.map((_, id) => node(`节点 ${id + 1}`, `down ${down[id]}`, id === argThrough ? '两条最深的链在这里拐弯，拼成直径。' : path.includes(id) ? '在直径上。' : '不在直径上。', [
      tree.children[id].length ? `down = ${weight[id]} + max(${tree.children[id].map((child) => down[child]).join(', ')}) = ${down[id]}` : `down = ${weight[id]}`,
      `过它最长 ${through[id]}`,
    ], tree.children[id].map((child) => from(child, `down[${child + 1}] = ${down[child]}`, path.includes(child))))),
    node('直径', diameter, `从节点 ${path[0] + 1} 走到节点 ${path.at(-1)! + 1}，一段一个点权。`, [`${add(path.map((id) => weight[id]))} = ${diameter}`], path.map((id) => from(id, `节点 ${id + 1}：${weight[id]}`))),
  ]
}

function ridge(): StageNode[] {
  const [first, second, third] = arms()
  return [
    tagged(node('屋脊 u', first + second, '路径的最高点，两边各挂一条向下链。', [`${first} + ${second} = ${first + second}`], [from(1, `最深 ${first}`), from(2, `次深 ${second}`), from(3, `第三条 ${third}`, false)]), `过 u 最长 = ${first} + ${second}`, 'up', 'accent'),
    tagged(node('最深孩子链', first, '来自一个孩子。'), `最深 ${first}`, 'down', 'chosen'),
    tagged(node('次深孩子链', second, '必须来自另一个孩子，不然要走回头路。'), `次深 ${second}`, 'down', 'chosen'),
    tagged(node('更短的孩子链', third, '一条路只能用两条，它用不上。'), `用不上 ${third}`, 'left'),
  ]
}

function best(): StageNode[] {
  const { arrive } = DATA
  const [first, second] = arrive.toSorted((a, b) => b - a)
  const [at1, at2] = [arrive.indexOf(first), arrive.indexOf(second)]
  return [
    ...arrive.map((value, i) => tagged(node(`孩子 ${i + 1} 的链`, value, '后序遍历，孩子先算好再回报给父亲。', ['down[c] + w']), String(value), 'down', i === at1 || i === at2 ? 'source' : undefined)),
    tagged(node('最大 best₁', first, '遇到更大的，原来的最大退成次大。', [], [from(at1, `孩子 ${at1 + 1}`)]), `最大 ${first}`, 'up', 'chosen'),
    tagged(node('次大 best₂', second, '和最大来自不同的孩子。', [], [from(at2, `孩子 ${at2 + 1}`)]), `次大 ${second}`, 'up', 'chosen'),
    tagged(node('过 u 的最长链', first + second, '合并完孩子，当场更新全局答案。', [`${first} + ${second} = ${first + second}`], [from(arrive.length, `最大 ${first}`), from(arrive.length + 1, `次大 ${second}`)]), `合计 ${first + second}`, 'up', 'accent'),
  ]
}

function centroid(): StageNode[] {
  const { balance: parent } = DATA
  const { tree, sz, n, worst, center } = pieces()
  const kids = tree.children[center]
  return [
    ...parent.map((_, id) => {
      const base = node(`节点 ${id + 1}`, id === center ? '重心' : undefined, `删掉它，最大的一块剩 ${worst[id]} 个点。`, [`n / 2 = ${n / 2}`], id === center ? kids.map((child, i) => from(n + i, `${sz[child]} 个点`)) : [])
      return id === center ? tagged(base, `重心：最大一块 ${worst[id]} ≤ ${n / 2}`, 'up', 'chosen') : base
    }),
    ...kids.map((child) => tagged(node(`节点 ${child + 1} 这一块`, sz[child], '孩子的子树大小，第一遍 DFS 就有。', [`sz[${child + 1}] = ${sz[child]}`]), `${sz[child]} 个点`, 'down', sz[child] === worst[center] ? 'accent' : undefined)),
  ]
}

export const NODES = { top, ridge, best, centroid }
