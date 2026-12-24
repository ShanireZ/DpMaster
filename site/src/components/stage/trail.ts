import type { StageNode } from './heroNodes.ts'

/** 從一個節點沿「被選」的來源一路往回，直到沒有來源為止。 */
export function trail(nodes: readonly StageNode[], start: number): Set<number> {
  const seen = new Set<number>()
  const queue = [start]
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue
    seen.add(id)
    queue.push(...nodes[id].sources.filter((source) => source.chosen).map((source) => source.id))
  }
  return seen
}
