import { buildRootedTree, solveTreeJointWeight } from '../../../../algorithms/tree-dp/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  parent: [-1, 0, 0, 0, 1, 1],
  weight: [5, 3, 2, 4, 6, 1],
  /** 插圖裡的中間點：節點 1 的鄰居全是孩子，節點 2 還有父親。 */
  hub: 0,
  inner: 1,
  chain: '(())',
}

export function solve() {
  return solveTreeJointWeight(buildRootedTree(DATA.parent, DATA.weight))
}
export const pairsOf = (ids: readonly number[]) => ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b] as [number, number]))
/** 能當中間點的節點：至少兩個鄰居。 */
export const hubs = () => solve().neighbors.flatMap((ids, id) => (ids.length > 1 ? [id] : []))

/** 以每一位結尾的合法括號子串數；match 是它配到的左括號。 */
export function brackets() {
  const { chain } = DATA
  const open: number[] = []
  const f: number[] = []
  const match: (number | null)[] = []
  Array.from(chain).forEach((letter, i) => {
    if (letter === '(') {
      open.push(i)
      f.push(0)
      match.push(null)
      return
    }
    const mate = open.pop()
    match.push(mate ?? null)
    f.push(mate === undefined ? 0 : (f[mate - 1] ?? 0) + 1)
  })
  return { f, match }
}

const square = (values: readonly number[]) => {
  const total = values.reduce((sum, value) => sum + value, 0)
  const squares = values.reduce((sum, value) => sum + value * value, 0)
  return `(${values.join(' + ')})² − (${values.map((value) => `${value}²`).join(' + ')}) = ${total * total} − ${squares} = ${total * total - squares}`
}

function top(): StageNode[] {
  const { weight } = DATA
  const { neighbors, midSum, totalSum, globalMax } = solve()
  const list = hubs()
  return [
    ...weight.map((value, id) => node(`节点 ${id + 1}`, `权 ${value}`, list.includes(id) ? '有两个以上的邻居，能当中间点。' : '只有一个邻居，当不了中间点。', list.includes(id) ? [square(neighbors[id].map((other) => weight[other]))] : [], list.includes(id) ? neighbors[id].map((other) => from(other, `邻居 ${other + 1}：${weight[other]}`, false)) : [])),
    ...list.map((id) => node(`以 ${id + 1} 为中点的点对`, midSum[id], '每道拱连着一对距离 2 的点。', [square(neighbors[id].map((other) => weight[other])), `全树合计 ${totalSum}，最大的一对 ${globalMax}`], [from(id, `中间点 ${id + 1}`)])),
  ]
}

function pairs(): StageNode[] {
  const { weight, hub } = DATA
  const { neighbors, midSum } = solve()
  const near = neighbors[hub]
  return [
    tagged(node('中间点 m', undefined, '距离 2 的两个点，中间一定隔着它。', [square(near.map((id) => weight[id]))], range(near.length, 1).map((i) => from(i, `邻居权 ${weight[near[i - 1]]}`))), 'm', 'down', 'accent'),
    ...near.map((id, i) => tagged(node('m 的邻居', `权 ${weight[id]}`, '离 m 一步。'), String(weight[id]), i === 1 ? 'left' : 'down', 'source')),
    ...pairsOf(range(near.length)).map(([a, b]) => tagged(node('一对距离 2 的点', weight[near[a]] * weight[near[b]], `正反各算一次，这一对在总和 ${midSum[hub]} 里占两份。`, [`${weight[near[a]]} × ${weight[near[b]]} = ${weight[near[a]] * weight[near[b]]}`], [from(a + 1, `权 ${weight[near[a]]}`), from(b + 1, `权 ${weight[near[b]]}`)]), `${weight[near[a]]}×${weight[near[b]]}`, b - a === 1 ? 'on' : 'up', 'chosen')),
  ]
}

function around(): StageNode[] {
  const { parent, weight, inner } = DATA
  const { neighbors, midSum } = solve()
  const near = neighbors[inner]
  return [
    ...parent.map((_, id) => {
      const base = node(`节点 ${id + 1}`, `权 ${weight[id]}`, id === inner ? '遍历到它时，扫一遍邻居就结算完。' : id === parent[inner] ? '父亲也是邻居，别漏掉。' : parent[id] === inner ? '孩子是邻居。' : '离 m 两步以上，这一次不看它。', id === inner ? [square(near.map((other) => weight[other]))] : [], id === inner ? near.map((other) => from(other, `${other === parent[inner] ? '父亲' : '孩子'}：${weight[other]}`)) : [])
      if (id === inner) return tagged(base, 'm', 'on', 'accent')
      return id === parent[inner] ? tagged(base, `父亲 ${weight[id]}`, 'up', 'chosen') : parent[id] === inner ? tagged(base, `孩子 ${weight[id]}`, 'down', 'source') : base
    }),
    tagged(node('以 m 为中点的乘积和', midSum[inner], '和的平方减去平方和，正好剩下两两相乘。', [square(near.map((other) => weight[other]))], [from(inner, 'm')]), `乘积和 ${midSum[inner]}`, 'up', 'accent'),
  ]
}

function bracket(): StageNode[] {
  const { chain } = DATA
  const { f, match } = brackets()
  return [
    ...Array.from(chain).map((letter, i) => tagged(node(`第 ${i + 1} 位 ${letter}`, `f = ${f[i]}`, letter === '(' ? '左括号结尾，不会是合法子串。' : `和第 ${match[i]! + 1} 位配成一对。`, letter === '(' ? ['f = 0'] : [`f = f[配对的前一位] + 1 = ${f[match[i]! - 1] ?? 0} + 1 = ${f[i]}`], match[i] === null ? [] : [from(match[i]!, `第 ${match[i]! + 1} 位的左括号`)]), `f=${f[i]}`, 'down', f[i] > 0 ? 'chosen' : undefined)),
    ...match.flatMap((mate, i) => (mate === null ? [] : [tagged(node('一对括号', chain.slice(mate, i + 1), '刚配好的这一对，连同里面的，就是一个合法子串。', [], [from(mate, '左括号'), from(i, '右括号')]), chain.slice(mate, i + 1), i - mate === 1 ? 'on' : 'up', 'source')])),
  ]
}

export const NODES = { top, pairs, around, bracket }
