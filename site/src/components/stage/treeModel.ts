import type { RerootFrame, RerootResult, BuiltTree } from '../demos/reroot/rerootSolver.ts'
import { buildTree as buildRerootTree, layoutTree as layoutReroot } from '../demos/reroot/rerootSolver.ts'
import type { Edge } from '../demos/reroot/rerootSolver.ts'
import type { IndepResult, RootedTree, TreeLayout } from '../demos/treedp/treedpSolver.ts'
import type { TreeNode as ScoreNode } from '../demos/interval/scoreTreeSolver.ts'
import type { CellState } from '../dp-engine/types.ts'
import type { TreeStage } from './stageTypes.ts'

/** 換根一步：樹永遠以「目前的根」重新懸掛，第二遍才會真的看到根在移動。 */
export function rerootStage(
  n: number,
  edges: Edge[],
  fixed: BuiltTree,
  result: RerootResult,
  frame: RerootFrame,
): TreeStage {
  const root = frame.rootHighlight ?? result.fixedRoot
  const { nodes, maxDepth } = layoutReroot(root === result.fixedRoot ? fixed : buildRerootTree(n, edges, root))
  const firstPass = frame.phase === 'intro' || frame.phase === 'pass1' || frame.phase === 'pass1done'

  const state = (id: number): CellState => {
    if (frame.phase === 'done' && id === root) return 'chosen'
    if (id === frame.active) return 'current'
    if (firstPass) {
      if (frame.phase === 'pass1' && fixed.parent[id] === frame.active) return 'source'
      return frame.szKnown[id] ? 'settled' : 'idle'
    }
    if (id === frame.fromParent) return 'source'
    return frame.distKnown[id] ? 'settled' : 'idle'
  }
  const lines = (id: number): string[] => {
    if (frame.phase === 'intro') return []
    if (firstPass) return frame.szKnown[id] ? [`sz=${result.sz[id]}`] : []
    return frame.distKnown[id] ? [`f=${result.dist[id]}`] : []
  }

  return {
    maxDepth,
    nodes: nodes.map((node) => ({
      id: node.id,
      label: String(node.id + 1),
      parent: node.parent,
      x: node.x,
      depth: node.depth,
      state: state(node.id),
      root: node.id === root,
      lines: lines(node.id),
    })),
    edges: edges.map(({ u, v }) => {
      const child = fixed.parent[u] === v ? u : v
      const parent = child === u ? v : u
      if (frame.phase === 'pass1' && frame.active === parent) {
        return { a: u, b: v, flow: [child, parent], chosen: false }
      }
      if (frame.phase === 'pass2' && frame.active === child && frame.fromParent === parent) {
        return { a: u, b: v, flow: [parent, child], chosen: true }
      }
      return { a: u, b: v, flow: null, chosen: false }
    }),
  }
}

interface Look {
  state: (id: number) => CellState
  lines: (id: number) => string[]
  /** 每條邊（父 → 子）上有沒有值在走、往哪走、是不是入選。 */
  edge?: (parent: number, child: number) => Partial<Pick<TreeStage['edges'][number], 'flow' | 'chosen' | 'tag'>>
}

const dress = (maxDepth: number, nodes: readonly { id: number; parent: number; x: number; depth: number }[], look: Look): TreeStage => ({
  maxDepth,
  nodes: nodes.map(({ id, parent, x, depth }) => ({ id, label: String(id + 1), parent, x, depth, state: look.state(id), root: parent < 0, lines: look.lines(id) })),
  edges: nodes.flatMap(({ id, parent }) => (parent < 0 ? [] : [{ a: parent, b: id, flow: null, chosen: false, ...look.edge?.(parent, id) }])),
})

/** 從選中的根拎起來的樹。 */
export function hangStage(tree: BuiltTree, look: Look): TreeStage {
  const { nodes, maxDepth } = layoutReroot(tree)
  return dress(maxDepth, nodes, look)
}

/** 根固定的樹。 */
export function rootedStage(tree: RootedTree, layout: TreeLayout, look: Look): TreeStage {
  return dress(layout.maxDepth, layout.nodes.map((node) => ({ ...node, parent: tree.parent[node.id] })), look)
}

/** 最大權獨立集一步：孩子的值流向正在結算的父親；最後一步點亮入選者。 */
export function indepStage(
  tree: RootedTree,
  weights: number[],
  layout: TreeLayout,
  result: IndepResult,
  stepIndex: number,
): TreeStage {
  const last = stepIndex >= result.steps.length - 1
  const step = result.steps[Math.min(stepIndex, result.steps.length - 1)]
  const settled = new Set(step.settled)

  const state = (id: number): CellState => {
    if (last) return result.chosen.has(id) ? 'chosen' : 'settled'
    if (id === step.u) return 'current'
    if (tree.parent[id] === step.u) return 'source'
    return settled.has(id) ? 'settled' : 'idle'
  }

  return {
    maxDepth: layout.maxDepth,
    nodes: layout.nodes.map((node) => ({
      id: node.id,
      label: String(node.id + 1),
      parent: tree.parent[node.id],
      x: node.x,
      depth: node.depth,
      state: state(node.id),
      root: tree.parent[node.id] < 0,
      lines: settled.has(node.id)
        ? [`0:${result.dp0[node.id]}`, `1:${result.dp1[node.id]}`]
        : [`w=${weights[node.id]}`],
    })),
    edges: layout.edges.map(({ a, b }) => {
      const [parent, child] = tree.parent[b] === a ? [a, b] : [b, a]
      // 選 u 只能接孩子的「不選」，不選 u 才接得到孩子的最優；兩種都由孩子流向 u。
      return { a, b, flow: parent === step.u ? [child, parent] : null, chosen: false }
    }),
  }
}

/** 加分二叉樹：選中的節點、它的整棵子樹，和中序裡同一段格子一起亮。 */
export function scoreStage(nodes: readonly ScoreNode[], maxDepth: number, selected: number): TreeStage {
  const { lo, hi } = nodes.find(({ id }) => id === selected + 1)!
  const inside = (id: number) => id >= lo && id <= hi
  const parent = new Map(nodes.flatMap(({ id, left, right }) => [left, right].flatMap((child) => (child ? [[child.id, id] as const] : []))))
  return {
    maxDepth,
    order: Array.from({ length: nodes.length }, (_, i) => ({ text: String(i + 1), on: inside(i + 1) })),
    nodes: nodes.map(({ id, score, subScore, x, depth }) => ({
      id: id - 1,
      label: String(id),
      parent: (parent.get(id) ?? 0) - 1,
      x,
      depth,
      state: id === selected + 1 ? 'current' : inside(id) ? 'chosen' : 'settled',
      root: !parent.has(id),
      lines: [`分 ${score}`, `dp ${subScore}`],
    })),
    edges: [...parent].map(([child, up]) => ({ a: up - 1, b: child - 1, flow: null, chosen: inside(child) && inside(up) })),
  }
}
