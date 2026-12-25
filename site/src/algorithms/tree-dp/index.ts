import { ignoreEvents } from '../contracts.ts'
import {
  executeTreeDominatingSet,
  executeTreeIndependentSet,
  executeTreeJointWeight,
  executeTreeKnapsack,
  executeTreeMaxSubtreeChain,
} from './internal.ts'

export interface RootedTree {
  n: number
  root: number
  parent: number[]
  children: number[][]
  postorder: number[]
  weight: number[]
}

export interface RootedNodeLayout {
  id: number
  x: number
  depth: number
}

export interface RootedTreeLayout {
  nodes: RootedNodeLayout[]
  byId: Map<number, RootedNodeLayout>
  maxDepth: number
  edges: { a: number; b: number }[]
}

export interface TreeIndependentSetResult {
  dp0: number[]
  dp1: number[]
  ans: number
  chosen: Set<number>
}

export interface TreeDominatingSetResult {
  d0: number[]
  d1: number[]
  d2: number[]
  ans: number
  guards: Set<number>
}

export interface TreeMaxSubtreeChainResult {
  down: number[]
  through: number[]
  ans: number
  diameter: number
  argMax: number
  argThrough: number
}

export interface TreeKnapsackResult {
  dp: number[][]
  sizeEdges: number[]
  ans: number
  order: number[]
}

export interface TreeJointWeightResult {
  neighbors: number[][]
  midSum: number[]
  midMax: number[]
  totalSum: number
  globalMax: number
}

export function buildRootedTree(parent: readonly number[], weight: readonly number[]): RootedTree {
  if (parent.length === 0 || parent.length !== weight.length) {
    throw new RangeError('tree parent and weight arrays must be non-empty and equally sized')
  }
  const n = parent.length
  const children = Array.from({ length: n }, () => [] as number[])
  let root = -1
  for (let node = 0; node < n; node++) {
    if (!Number.isFinite(weight[node])) throw new RangeError('tree weights must be finite')
    if (parent[node] < 0) {
      if (root !== -1) throw new RangeError('tree must have exactly one root')
      root = node
    } else {
      if (parent[node] >= n || parent[node] === node) throw new RangeError('tree parent is out of range')
      children[parent[node]].push(node)
    }
  }
  if (root === -1) throw new RangeError('tree must have a root')
  const postorder: number[] = []
  const stack: Array<[number, boolean]> = [[root, false]]
  const seen = new Set<number>()
  while (stack.length > 0) {
    const [node, visited] = stack.pop() as [number, boolean]
    if (visited) {
      postorder.push(node)
      continue
    }
    if (seen.has(node)) throw new RangeError('tree parent array must be acyclic')
    seen.add(node)
    stack.push([node, true])
    for (let index = children[node].length - 1; index >= 0; index--) stack.push([children[node][index], false])
  }
  if (seen.size !== n) throw new RangeError('tree parent array must be connected')
  return { n, root, parent: [...parent], children, postorder, weight: [...weight] }
}

export function layoutRootedTree(tree: RootedTree): RootedTreeLayout {
  const depth = Array<number>(tree.n).fill(0)
  const x = Array<number>(tree.n).fill(0)
  let leafCursor = 0
  const leafCount = tree.children.filter((children) => children.length === 0).length
  const span = Math.max(1, leafCount - 1)
  const place = (node: number, level: number): number => {
    depth[node] = level
    if (tree.children[node].length === 0) {
      x[node] = leafCount === 1 ? 0.5 : leafCursor / span
      leafCursor++
      return x[node]
    }
    x[node] = tree.children[node].reduce((sum, child) => sum + place(child, level + 1), 0) / tree.children[node].length
    return x[node]
  }
  place(tree.root, 0)
  const nodes = Array.from({ length: tree.n }, (_, id): RootedNodeLayout => ({ id, x: x[id], depth: depth[id] }))
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const edges: { a: number; b: number }[] = []
  for (let node = 0; node < tree.n; node++) {
    for (const child of tree.children[node]) edges.push({ a: node, b: child })
  }
  return { nodes, byId, maxDepth: Math.max(...depth), edges }
}

export function solveTreeIndependentSet(tree: RootedTree): TreeIndependentSetResult {
  return executeTreeIndependentSet(tree, ignoreEvents)
}

export function solveTreeDominatingSet(tree: RootedTree): TreeDominatingSetResult {
  return executeTreeDominatingSet(tree, ignoreEvents)
}

export function solveTreeMaxSubtreeChain(tree: RootedTree): TreeMaxSubtreeChainResult {
  return executeTreeMaxSubtreeChain(tree, ignoreEvents)
}

export function solveTreeKnapsack(
  tree: RootedTree,
  parentEdge: readonly number[],
  edgeLimit: number,
): TreeKnapsackResult {
  return executeTreeKnapsack(tree, parentEdge, edgeLimit, ignoreEvents)
}

export function solveTreeJointWeight(tree: RootedTree): TreeJointWeightResult {
  return executeTreeJointWeight(tree, ignoreEvents)
}

/** 最長鏈的節點，從一端走到另一端；中間那個拐彎的點是 argThrough。 */
export function traceTreeChain(tree: RootedTree, { down, argThrough }: Pick<TreeMaxSubtreeChainResult, 'down' | 'argThrough'>): number[] {
  const deepest = (node: number) => tree.children[node].filter((child) => down[child] > 0).sort((a, b) => down[b] - down[a])
  const walk = (node: number): number[] => {
    const [next] = deepest(node)
    return next === undefined ? [node] : [node, ...walk(next)]
  }
  const [first, second] = deepest(argThrough)
  return [
    ...(first === undefined ? [] : walk(first).reverse()),
    argThrough,
    ...(second === undefined ? [] : walk(second)),
  ]
}

/** 最優方案裡，每個節點的子樹分到幾條邊、哪些節點連向父親的邊被保留。 */
export function traceTreeKnapsack(
  tree: RootedTree,
  parentEdge: readonly number[],
  { dp, sizeEdges }: Pick<TreeKnapsackResult, 'dp' | 'sizeEdges'>,
  edgeLimit: number,
): { share: (number | null)[]; kept: Set<number> } {
  const share = Array<number | null>(tree.n).fill(null)
  const kept = new Set<number>()
  const give = (children: readonly number[], left: number): { value: number; takes: number[] } => {
    const [child, ...rest] = children
    if (child === undefined) return { value: 0, takes: [] }
    let best = { value: -Infinity, takes: [] as number[] }
    for (let take = 0; take <= Math.min(left, sizeEdges[child] + 1); take++) {
      const others = give(rest, left - take)
      const value = (take === 0 ? 0 : parentEdge[child] + dp[child][take - 1]) + others.value
      if (value > best.value) best = { value, takes: [take, ...others.takes] }
    }
    return best
  }
  const visit = (node: number, edges: number): void => {
    share[node] = edges
    give(tree.children[node], edges).takes.forEach((take, index) => {
      if (take === 0) return
      const child = tree.children[node][index]
      kept.add(child)
      visit(child, take - 1)
    })
  }
  visit(tree.root, Math.min(edgeLimit, sizeEdges[tree.root]))
  return { share, kept }
}
