import type { PartId } from '../../data/catalog.ts'

/** 可重現的偽隨機：同一種子永遠得到同一座地形，預繪製與測試才有依據。 */
export function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface HomeNode {
  id: number
  layer: number
  /** 地面座標：x 向右，z 朝向觀看者。 */
  x: number
  z: number
  family: PartId
  size: number
}

export interface HomeEdge {
  from: number
  to: number
  weight: number
}

export interface HomeGraph {
  nodes: HomeNode[]
  edges: HomeEdge[]
  /** 光束預設落點。 */
  start: number
}

const LAYERS = [3, 5, 6, 7, 8, 8, 8, 8, 8, 7, 7, 6, 5]
const FAMILIES: readonly PartId[] = ['b', 'b', 'b', 'a', 'a', 'c', 'f', 'd', 'd', 'g', 'g', 'e', 'e']

/** 種子 3838：最優路徑由光束落點先往前方走，再從標題下方通過。
 * 首頁地形：真正的分層帶權狀態圖，每條邊只從較早的層指向下一層。 */
export function homeGraph(seed = 3838): HomeGraph {
  const random = seeded(seed)
  const nodes: HomeNode[] = []
  const layers = LAYERS.map((count, layer) =>
    Array.from({ length: count }, (_, index) => {
      const spread = count === 1 ? 0.5 : index / (count - 1)
      const node: HomeNode = {
        id: nodes.length,
        layer,
        x: -10 + layer * 2.1 + (random() - 0.5) * 1.1,
        z: (layer === 0 ? -2.6 : -5) + spread * (layer === 0 ? 6.6 : 11.4) + (random() - 0.5) * 0.9,
        family: FAMILIES[(layer + (random() < 0.24 ? 1 : 0)) % FAMILIES.length],
        size: 0.5 + random() * 0.42,
      }
      nodes.push(node)
      return node
    }),
  )
  const edges: HomeEdge[] = []
  const connect = (from: HomeNode, to: HomeNode) => {
    if (edges.some((edge) => edge.from === from.id && edge.to === to.id)) return
    edges.push({ from: from.id, to: to.id, weight: 1 + Math.floor(random() * 9) })
  }
  const nearest = (node: HomeNode, among: HomeNode[]) =>
    among.toSorted((a, b) => Math.abs(a.z - node.z) - Math.abs(b.z - node.z))
  for (let layer = 0; layer + 1 < layers.length; layer++) {
    for (const node of layers[layer]) {
      for (const next of nearest(node, layers[layer + 1]).slice(0, random() < 0.45 ? 3 : 2)) connect(node, next)
    }
    // 下一層每格至少有一個來源。
    for (const next of layers[layer + 1]) {
      if (!edges.some((edge) => edge.to === next.id)) connect(nearest(next, layers[layer])[0], next)
    }
  }
  return { nodes, edges, start: layers[0][0].id }
}

/** 從 start 走到最後一層、權值和最大的路徑（後綴 DP；平手取編號小的）。 */
export function bestPathFrom(graph: HomeGraph, start: number): number[] {
  const best = new Map<number, { value: number; next: number }>()
  for (const node of graph.nodes.toReversed()) {
    let choice = { value: 0, next: -1 }
    for (const edge of graph.edges) {
      if (edge.from !== node.id) continue
      const value = edge.weight + best.get(edge.to)!.value
      if (choice.next < 0 || value > choice.value) choice = { value, next: edge.to }
    }
    best.set(node.id, choice)
  }
  const path = [start]
  for (let next = best.get(start)!.next; next >= 0; next = best.get(next)!.next) path.push(next)
  return path
}

export function pathWeight(graph: HomeGraph, path: readonly number[]): number {
  return path.slice(1).reduce((sum, to, index) =>
    sum + graph.edges.find((edge) => edge.from === path[index] && edge.to === to)!.weight, 0)
}

/** 每個狀態「從任一起點走來」的最大權值，以及它選了哪個前驅（前綴 DP）。 */
export function incomingOf(graph: HomeGraph, target: number): { from: number; chosen: boolean }[] {
  const best = new Map<number, number>()
  let sources: { from: number; value: number }[] = []
  for (const node of graph.nodes) {
    const candidates = graph.edges
      .filter((edge) => edge.to === node.id)
      .map((edge) => ({ from: edge.from, value: best.get(edge.from)! + edge.weight }))
    best.set(node.id, Math.max(0, ...candidates.map((candidate) => candidate.value)))
    if (node.id === target) {
      sources = candidates
      break
    }
  }
  const top = Math.max(...sources.map((source) => source.value))
  const winner = sources.findIndex((source) => source.value === top)
  return sources.map((source, index) => ({ from: source.from, chosen: index === winner }))
}

export interface JumpChain {
  value: number[]
  from: number[]
  path: number[]
}

/** 線性鏈：f[i] = a[i] + max(f[i-1], f[i-2], f[i-3])，回溯到最後一節。 */
export function jumpChain(values: readonly number[], reach = 3): JumpChain {
  const value: number[] = []
  const from: number[] = []
  values.forEach((own, i) => {
    let best = -1
    for (let j = Math.max(0, i - reach); j < i; j++) if (best < 0 || value[j] > value[best]) best = j
    value.push(own + (best < 0 ? 0 : value[best]))
    from.push(best)
  })
  const path: number[] = []
  for (let i = values.length - 1; i >= 0; i = from[i]) path.unshift(i)
  return { value, from, path }
}

export function matrixProduct(a: readonly (readonly number[])[], b: readonly (readonly number[])[]): number[][] {
  return a.map((row) => b[0].map((_, column) => row.reduce((sum, value, k) => sum + value * b[k][column], 0)))
}

export interface MergeStep {
  left: number
  split: number
  right: number
}

/** 由分割表還原合併順序：先短後長，最後一步是整個區間。 */
export function mergeOrder(splitOf: (left: number, right: number) => number, count: number): MergeStep[] {
  const steps: MergeStep[] = []
  const visit = (left: number, right: number) => {
    if (left >= right) return
    const split = splitOf(left, right)
    visit(left, split)
    visit(split + 1, right)
    steps.push({ left, split, right })
  }
  visit(0, count - 1)
  return steps
}
