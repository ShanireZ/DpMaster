import type { RerootFrame, RerootResult, BuiltTree } from '../demos/reroot/rerootSolver.ts'
import { buildTree as buildRerootTree, layoutTree as layoutReroot } from '../demos/reroot/rerootSolver.ts'
import type { Edge } from '../demos/reroot/rerootSolver.ts'
import type { IndepResult, RootedTree, TreeLayout } from '../demos/treedp/treedpSolver.ts'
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
