import { buildRerootTree, solveRerootEccentricity } from '../../../../algorithms/reroot/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  /** 主鏈 1-2-3-4-5，節點 3 上多一支 6。 */
  parent: [-1, 0, 1, 2, 3, 2],
  /** 看兩支較量的點：往上比往下遠。 */
  picked: 3,
}

export function solve() {
  const { parent } = DATA
  const tree = buildRerootTree(parent.length, parent.flatMap((u, v) => (u < 0 ? [] : [{ u, v }])))
  return { tree, ...solveRerootEccentricity(tree) }
}
/** 把樹從 root 拎起來，每個點離它多遠。 */
export function hang(root: number) {
  const { parent } = DATA
  return buildRerootTree(parent.length, parent.flatMap((u, v) => (u < 0 ? [] : [{ u, v }])), root)
}

const both = (id: number) => {
  const { down1, up, ecc } = solve()
  return [`max(${down1[id]}, ${up[id]}) = ${ecc[id]}`]
}
/** 偏心距是被離它最遠的點決定的；一樣遠的全都列出來。只是量距離的對象，不是值的來處，所以不算「被選」。 */
const farthest = (id: number) => {
  const { depth } = hang(id)
  const far = Math.max(...depth)
  return depth.flatMap((steps, other) => (steps === far ? [from(other, `最远的节点 ${other + 1}：${far} 步`, false)] : []))
}

function top(): StageNode[] {
  const { ecc, center, radius } = solve()
  const deep = hang(center).depth
  return [
    ...ecc.map((far, id) => node(`节点 ${id + 1}`, `偏心距 ${far}`, id === center ? '从这里拎起来，树垂得最短，它是中心。' : `离中心 ${deep[id]}。从它拎起来，树会垂 ${far} 层。`, both(id), farthest(id))),
    node('半径', radius, '从中心拎起来，最深的一层。', [`min(${ecc.join(', ')}) = ${radius}`], [from(center, `节点 ${center + 1}`)]),
  ]
}

function ecc(): StageNode[] {
  const { ecc: far, center, diameter } = solve()
  const ends = far.flatMap((value, id) => (value === diameter ? [id] : []))
  return [
    ...far.map((value, id) => tagged(node(`节点 ${id + 1}`, value, id === center ? '最远也只要这么远，它是中心。' : '走到最远的点要这么多步。', both(id), farthest(id)), `e=${value}`, 'up', id === center ? 'chosen' : undefined)),
    tagged(node('直径', diameter, '最长的一条链，也是最大的偏心距。', [`节点 ${ends[0] + 1} 到节点 ${ends.at(-1)! + 1}：${diameter} 步`], [from(ends[0], `端点 ${ends[0] + 1}`), from(ends.at(-1)!, `端点 ${ends.at(-1)! + 1}`)]), `直径 ${diameter}`, 'up', 'accent'),
  ]
}

function arms(): StageNode[] {
  const { picked: u } = DATA
  const { down1, up, ecc: far } = solve()
  return [
    tagged(node(`节点 ${u + 1}`, far[u], '两支里取较长的一支。', both(u), [from(1, `向上 ${up[u]}`, up[u] >= down1[u]), from(2, `向下 ${down1[u]}`, down1[u] > up[u])]), `e = max(${up[u]}, ${down1[u]}) = ${far[u]}`, 'up', 'accent'),
    tagged(node('向上最长链 up', up[u], '第二遍由父亲传下来，避开自己这一支。'), `up = ${up[u]}`, 'down', 'chosen'),
    tagged(node('向下最长链 down', down1[u], '第一遍从叶子收上来。'), `down = ${down1[u]}`, 'down', 'source'),
  ]
}

export const NODES = { top, ecc, arms }
