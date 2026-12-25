import { buildRerootTree, solveRerootInOut } from '../../../../algorithms/reroot/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  parent: [-1, 0, 0, 1, 1, 3, 2, 2],
  picked: 1,
  small: [-1, 0, 0, 1, 1],
}

export function solve(parent: readonly number[]) {
  const tree = buildRerootTree(parent.length, parent.flatMap((u, v) => (u < 0 ? [] : [{ u, v }])))
  return { tree, ...solveRerootInOut(tree) }
}
export function inside(parent: readonly number[], root: number): boolean[] {
  return parent.map((_, id) => {
    for (let at = id; at >= 0; at = parent[at]) if (at === root) return true
    return false
  })
}

/** 抽出來的子樹、留下的樹，與兩段加起來的距離和。 */
function split(tags: boolean): StageNode[] {
  const { parent, picked: u } = DATA
  const { tree, down, up, dist, sz, n } = solve(parent)
  const steps = (id: number) => tree.depth[id] - tree.depth[u]
  const within = inside(parent, u)
  const above = parent[u]
  const mark = (base: StageNode, text: string, side: 'up' | 'down' | 'left' | 'right' | 'on', tone?: 'source' | 'chosen' | 'accent') => (tags ? tagged(base, text, side, tone) : base)
  return [
    ...parent.map((back, id) => {
      const base = node(`节点 ${id + 1}`, undefined, id === u ? '要算它到所有点的距离和。' : within[id] ? '在它的子树里，往下走就到。' : '在子树外，要先经过父亲。', [], id === u ? [from(parent.length, `子树内 ${down[u]}`), from(parent.length + 1, `子树外 ${up[u]}`)] : [])
      if (id === u) return mark(base, 'u', 'on', 'accent')
      return id === above ? mark(base, '父亲', 'on') : back < 0 && back === above ? base : base
    }),
    mark(node(`子树内 down[${u + 1}]`, down[u], '第一遍从下往上算好。', [`到子树里 ${sz[u] - 1} 个点的距离加起来是 ${down[u]}`], parent.flatMap((_, id) => (within[id] && id !== u ? [from(id, `到节点 ${id + 1}：${steps(id)} 步`)] : []))), `down = ${down[u]}`, 'right', 'source'),
    mark(node(`子树外 up[${u + 1}]`, up[u], '第二遍由父亲传下来：父亲的全部，减去朝自己这边的一份。', [`(${dist[above]} − (${down[u]} + ${sz[u]})) + (${n} − ${sz[u]}) = ${up[u]}`], [from(above, `父亲 ${above + 1} 的距离和 ${dist[above]}`, false)]), `up = ${up[u]}`, 'right', 'chosen'),
    mark(node(`dist[${u + 1}]`, dist[u], '两段叠起来，就是到所有点的距离和。', [`${down[u]} + ${up[u]} = ${dist[u]}`], [from(parent.length, `down = ${down[u]}`), from(parent.length + 1, `up = ${up[u]}`)]), `dist = ${dist[u]}`, 'up', 'accent'),
  ]
}

function passes(): StageNode[] {
  const { small } = DATA
  const n = small.length
  const { tree, down, up, dist, sz } = solve(small)
  return [
    ...small.map((_, id) => tagged(node(`第一遍，节点 ${id + 1}`, down[id], tree.children[id].length ? '孩子都算完，才轮到它。' : '叶子最先，子树里只有自己。', tree.children[id].length ? [`${tree.children[id].map((c) => `(${down[c]} + ${sz[c]})`).join(' + ')} = ${down[id]}`] : [], tree.children[id].map((c) => from(c, `孩子 ${c + 1}：${down[c]}`))), String(down[id]), 'on')),
    ...small.map((back, id) => tagged(node(`第二遍，节点 ${id + 1}`, up[id], back < 0 ? '根没有子树外。' : '父亲先算完，再传给它。', back < 0 ? [] : [`(${dist[back]} − (${down[id]} + ${sz[id]})) + (${n} − ${sz[id]}) = ${up[id]}`], back < 0 ? [] : [from(n + back, `父亲 ${back + 1}`)]), String(up[id]), 'on')),
    tagged(node('第一遍：down', undefined, '后序，从叶子往根收。'), '第一遍 down ↑', 'down', 'source'),
    tagged(node('第二遍：up', undefined, '前序，从根往叶子传。'), '第二遍 up ↓', 'down', 'chosen'),
  ]
}

export const NODES = { top: () => split(false), split: () => split(true), passes }
