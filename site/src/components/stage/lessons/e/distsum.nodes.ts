import { buildRerootTree, solveRerootDistance } from '../../../../algorithms/reroot/index.ts'
import type { RerootEdge } from '../../../../algorithms/reroot/index.ts'
import { from, node, range, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  /** 六個村：parent[i] 是路的另一端，length[i] 是那條路的長度。 */
  parent: [-1, 0, 0, 1, 1, 2],
  length: [0, 2, 1, 1, 2, 1],
  people: [1, 2, 1, 4, 1, 2],
  /** 換根圖看的那條路：從 u 挪到 v。 */
  move: { u: 0, v: 1 },
  chain: [1, 1, 4],
}

function solve(parent: readonly number[], people: readonly number[], length: readonly number[]) {
  const edges = parent.flatMap((u, v): RerootEdge[] => (u < 0 ? [] : [{ u, v, w: length[v] }]))
  const tree = buildRerootTree(parent.length, edges, 0, people)
  return { tree, ...solveRerootDistance(tree, 'nodeWeighted') }
}
export const villages = () => solve(DATA.parent, DATA.people, DATA.length)
export const line = () => solve(DATA.chain.map((_, i) => i - 1), DATA.chain, DATA.chain.map(() => 1))

/** 從 start 到每個村的路長。 */
export function reach(start: number, { tree }: { tree: ReturnType<typeof buildRerootTree> } = villages()): number[] {
  const out = range(tree.n).map(() => 0)
  const walk = (id: number, back: number) => tree.adj[id].forEach(({ to, w }) => {
    if (to === back) return
    out[to] = out[id] + w
    walk(to, id)
  })
  walk(start, -1)
  return out
}

function top(): StageNode[] {
  const { tree, dist, sz, totalW, bestNode } = villages()
  return dist.map((value, id) => {
    const up = tree.parent[id]
    const w = DATA.length[id]
    return node(
      `在 ${id + 1} 村集合`, value, id === bestNode ? `${id + 1} 村住 ${DATA.people[id]} 人。总路程最短，就在这里集合。` : `${id + 1} 村住 ${DATA.people[id]} 人。`,
      up < 0 ? [reach(id).map((far, i) => `${DATA.people[i]}×${far}`).join(' + ') + ` = ${value}`] : [`${dist[up]} + ${w} × (${totalW} − 2 × ${sz[id]}) = ${value}`],
      up < 0 ? [] : [from(up, `从 ${up + 1} 村挪过来，走长 ${w} 的路`)],
    )
  })
}

function setup(): StageNode[] {
  const { bestNode, dist } = villages()
  const far = reach(bestNode)
  return DATA.people.map((count, id) => tagged(node(
    `${id + 1} 村`, `${count} 人`, id === bestNode ? '在这里集合，总路程最短。' : `走到 ${bestNode + 1} 村要 ${far[id]}。`,
    id === bestNode ? [`${far.map((d, i) => `${DATA.people[i]}×${d}`).join(' + ')} = ${dist[id]}`] : [`${count} × ${far[id]} = ${count * far[id]}`],
    id === bestNode ? DATA.people.flatMap((c, i) => (i === id ? [] : [from(i, `${i + 1} 村 ${c} 人走 ${far[i]}`)])) : [],
  ), `×${count}`, id === 0 ? 'up' : 'down', id === bestNode ? 'chosen' : undefined))
}

function brute(): StageNode[] {
  const all = line()
  const n = DATA.chain.length
  return range(n).flatMap((root) => {
    const far = reach(root, all)
    const best = root === all.bestNode
    return [
      ...DATA.chain.map((count, id) => node(`第 ${root + 1} 遍，${id + 1} 村`, `${count} 人`, id === root ? '这一遍在这里集合。' : `走 ${far[id]}。`, [`${count} × ${far[id]} = ${count * far[id]}`])),
      tagged(node(`在 ${root + 1} 村集合`, all.dist[root], '把每个村重新走一遍才知道。', [`${far.map((d, i) => `${DATA.chain[i]}×${d}`).join(' + ')} = ${all.dist[root]}`], DATA.chain.map((_, id) => from(root * (n + 1) + id, `${id + 1} 村`))), String(all.dist[root]), 'right', best ? 'chosen' : undefined),
    ]
  })
}

function coef(): StageNode[] {
  const { sz, dist, totalW } = villages()
  const { u, v } = DATA.move
  const w = DATA.length[v]
  const outside = totalW - sz[v]
  return [
    tagged(node(`${v + 1} 村那侧的人 sz[v]`, sz[v], `集合点挪过来，每人近 ${w}。`, [`${sz[v]} × (−${w}) = −${sz[v] * w}`]), `${sz[v]} 人，各近 ${w}`, 'down', 'chosen'),
    tagged(node('其余的人 W − sz[v]', outside, `集合点挪走了，每人远 ${w}。`, [`${totalW} − ${sz[v]} = ${outside}`, `${outside} × ${w} = ${outside * w}`]), `${outside} 人，各远 ${w}`, 'down', 'invalid'),
    tagged(node('换根后的变化', dist[v] - dist[u], '重的一边决定往哪里挪更省。', [`f[${v + 1}] = f[${u + 1}] + ${w} × (${outside} − ${sz[v]})`, `${dist[u]} − ${dist[u] - dist[v]} = ${dist[v]}`], [from(0, `${sz[v]} 人各近 ${w}`), from(1, `${outside} 人各远 ${w}`)]), `总路程 ${dist[u]} → ${dist[v]}`, 'up', 'accent'),
  ]
}

export const NODES = { top, setup, brute, coef }
