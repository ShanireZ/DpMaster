import { describe, expect, it } from 'vitest'
import { knapsack1D, knapsack2D } from '../demos/knapsack/solvers.ts'
import { lcs2D } from '../demos/grid/lcsSolver.ts'
import { maxSquare2D } from '../demos/grid/maxSquareSolver.ts'
import { twoPath2D } from '../demos/grid/twoPathSolver.ts'
import { stoneMerge } from '../demos/interval/stoneSolver.ts'
import { buildTree, rerootDistSum, rerootFrames } from '../demos/reroot/rerootSolver.ts'
import { buildTree as buildRooted, layoutTree as layoutRooted, solveIndepSet } from '../demos/treedp/treedpSolver.ts'
import type { VizModel } from '../dp-engine/types.ts'
import { describeTable, formatCell, originsOf, writerIndex } from './tableModel.ts'
import { indepStage, rerootStage } from './treeModel.ts'
import {
  bestPathFrom,
  homeGraph,
  incomingOf,
  jumpChain,
  matrixProduct,
  mergeOrder,
  pathWeight,
} from './heroModels.ts'

const ITEMS = [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }]
const GRID = [[1, 0, 1, 1, 0], [1, 1, 1, 1, 0], [0, 1, 1, 1, 1], [1, 1, 1, 1, 1]]
const WEIGHTS = [[1, 2, 3], [2, 5, 1], [3, 1, 4]]

const MODELS: [string, VizModel][] = [
  ['knapsack 2D', knapsack2D(ITEMS, 8)],
  ['knapsack reverse', knapsack1D(ITEMS, 8, 'reverse')],
  ['knapsack forward', knapsack1D(ITEMS, 8, 'forward')],
  ['lcs', lcs2D('ABCBDAB', 'BDCAB').model],
  ['stone min', stoneMerge([7, 6, 5, 4], 'min')],
  ['stone max', stoneMerge([7, 6, 5, 4], 'max')],
  ['max square', maxSquare2D(GRID)],
  ['two path', twoPath2D(WEIGHTS)],
]

describe('describeTable', () => {
  it.each(MODELS)('%s: every step carries exactly the frame values, states and arrows', (_, model) => {
    model.frames.forEach((frame, index) => {
      const stage = describeTable(model, index)
      expect(stage.cells).toHaveLength(model.rows * model.cols)
      for (const cell of stage.cells) {
        expect(cell.text).toBe(formatCell(frame.values[cell.r][cell.c]))
        expect(cell.state).toBe(frame.states[`${cell.r},${cell.c}`] ?? 'idle')
      }
      expect(stage.arcs).toHaveLength((frame.arrows?.length ?? 0) + (frame.belowArrows?.length ?? 0))
      if (frame.active) for (const arc of stage.arcs) expect(arc.to).toEqual(frame.active)
    })
  })

  it('formats blanks and negative infinity like the flat table and clamps the index', () => {
    expect([null, -1e9, 0, 12].map(formatCell)).toEqual(['·', '−∞', '0', '12'])
    const model = MODELS[0][1]
    expect(describeTable(model, 9999)).toEqual(describeTable(model, model.frames.length - 1))
  })
})

describe('writerIndex and originsOf', () => {
  it('finds the last write for a filled cell and the next write for a blank one', () => {
    const model = knapsack2D(ITEMS, 8)
    const target = { r: 2, c: 5 }
    const written = model.frames.findIndex((frame) => frame.active?.r === 2 && frame.active.c === 5)
    expect(writerIndex(model, model.frames.length - 1, target)).toBe(written)
    expect(writerIndex(model, 1, target)).toBe(written)
    expect(writerIndex(model, 5, { r: 0, c: 3 })).toBe(0)
    expect(originsOf(model, model.frames.length - 1, target).map((arc) => arc.from)).toEqual([
      { r: 1, c: 5 },
      { r: 1, c: 2 },
    ])
    expect(originsOf(model, 1, target)).toEqual([])
  })

  it('picks the latest rewrite of a rolling array and never a later one', () => {
    const model = knapsack1D(ITEMS, 8, 'reverse')
    const writes = model.frames.flatMap((frame, index) => (frame.active?.c === 8 ? [index] : []))
    expect(writes.length).toBeGreaterThan(1)
    expect(writerIndex(model, model.frames.length - 1, { r: 0, c: 8 })).toBe(writes.at(-1))
    expect(writerIndex(model, writes[1] - 1, { r: 0, c: 8 })).toBe(writes[0])
  })

  it('reports cells the algorithm never fills', () => {
    expect(writerIndex(stoneMerge([7, 6, 5, 4]), 0, { r: 3, c: 0 })).toBe(-1)
  })
})

describe('story props follow the computed state', () => {
  it.each([
    ['2D', knapsack2D(ITEMS, 8)],
    ['reverse', knapsack1D(ITEMS, 8, 'reverse')],
    ['forward', knapsack1D(ITEMS, 8, 'forward')],
  ])('the %s pack is worth exactly the cell it stands for', (_, model) => {
    for (const frame of model.frames) {
      if (frame.prop?.kind !== 'pack' || !frame.active) continue
      const value = frame.prop.taken.reduce((sum, item) => sum + ITEMS[item].v, 0)
      const weight = frame.prop.taken.reduce((sum, item) => sum + ITEMS[item].w, 0)
      expect(value).toBe(frame.values[frame.active.r][frame.active.c])
      expect(weight).toBeLessThanOrEqual(frame.active.c)
    }
  })

  it('shows the forward bug as copies of the same item', () => {
    const prop = knapsack1D([{ w: 2, v: 3 }], 6, 'forward').frames.at(-1)!.prop
    expect(prop?.kind === 'pack' && prop.taken).toEqual([0, 0, 0])
    const right = knapsack1D([{ w: 2, v: 3 }], 6, 'reverse').frames.at(-1)!.prop
    expect(right?.kind === 'pack' && right.taken).toEqual([0])
  })

  it('keeps the chosen beads in order and spelling the LCS', () => {
    const { model, lcs } = lcs2D('ABCBDAB', 'BDCAB')
    const prop = model.frames.at(-1)!.prop
    if (prop?.kind !== 'beads') throw new Error('expected beads')
    const ordered = prop.chosen.toSorted((a, b) => a[0] - b[0])
    expect(ordered.map(([i]) => 'ABCBDAB'[i]).join('')).toBe(lcs)
    expect(ordered.map(([, j]) => 'BDCAB'[j]).join('')).toBe(lcs)
  })

  it('grows the square to the side stored in the cell', () => {
    for (const frame of maxSquare2D(GRID).frames) {
      if (frame.prop?.kind !== 'field' || !frame.active) continue
      expect(frame.prop.square?.side ?? 0).toBe(frame.values[frame.active.r][frame.active.c])
    }
  })

  it('draws two-path sources from the previous layer only', () => {
    const model = twoPath2D(WEIGHTS)
    let checked = 0
    for (const frame of model.frames) {
      for (const arrow of frame.belowArrows ?? []) {
        expect(frame.below?.[arrow.from.r][arrow.from.c]).not.toBeNull()
        const values = frame.belowArrows!.map((other) => frame.below![other.from.r][other.from.c]!)
        if (arrow.kind === 'chosen') {
          expect(frame.below![arrow.from.r][arrow.from.c]).toBe(Math.max(...values))
          checked++
        }
      }
    }
    expect(checked).toBe(model.frames.filter((frame) => frame.below && frame.active).length)
  })
})

describe('tree stages', () => {
  const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].map(([u, v]) => ({ u, v }))
  const fixed = buildTree(7, edges, 0)
  const result = rerootDistSum(fixed)

  it('re-hangs the tree from the root of each step and keeps every label', () => {
    for (const frame of rerootFrames(fixed, result)) {
      const stage = rerootStage(7, edges, fixed, result, frame)
      const root = stage.nodes.find((node) => node.root)!
      expect(root.id).toBe(frame.rootHighlight ?? 0)
      expect(root.depth).toBe(0)
      expect(stage.nodes.filter((node) => node.parent < 0)).toHaveLength(1)
      for (const node of stage.nodes) {
        if (frame.phase === 'pass2' && frame.distKnown[node.id]) expect(node.lines).toEqual([`f=${result.dist[node.id]}`])
        if (frame.phase === 'pass1' && frame.szKnown[node.id]) expect(node.lines).toEqual([`sz=${result.sz[node.id]}`])
      }
      const flows = stage.edges.filter((edge) => edge.flow)
      if (frame.phase === 'pass2') expect(flows.map((edge) => edge.flow)).toEqual([[frame.fromParent, frame.active]])
    }
  })

  it('lights exactly the optimal independent set on the last step', () => {
    const weights = [3, 6, 2, 5, 4, 7]
    const tree = buildRooted([-1, 0, 0, 0, 1, 1], weights)
    const solved = solveIndepSet(tree)
    const last = indepStage(tree, weights, layoutRooted(tree), solved, solved.steps.length - 1)
    const lit = last.nodes.filter((node) => node.state === 'chosen').map((node) => node.id)
    expect(new Set(lit)).toEqual(solved.chosen)
    expect(lit.reduce((sum, id) => sum + weights[id], 0)).toBe(solved.ans)
    for (const id of lit) expect(lit).not.toContain(tree.parent[id])
    const first = indepStage(tree, weights, layoutRooted(tree), solved, 0)
    expect(first.nodes.filter((node) => node.state === 'current')).toHaveLength(1)
  })
})

describe('hero models', () => {
  const graph = homeGraph()
  const next = (id: number) => graph.edges.filter((edge) => edge.from === id).map((edge) => edge.to)
  const enumerate = (id: number): number[][] =>
    next(id).length === 0 ? [[id]] : next(id).flatMap((to) => enumerate(to).map((tail) => [id, ...tail]))

  it('is one reproducible layered graph without dead ends', () => {
    expect(homeGraph()).toEqual(graph)
    const lastLayer = Math.max(...graph.nodes.map((node) => node.layer))
    for (const edge of graph.edges) expect(graph.nodes[edge.to].layer).toBe(graph.nodes[edge.from].layer + 1)
    for (const node of graph.nodes) {
      if (node.layer < lastLayer) expect(next(node.id).length).toBeGreaterThan(0)
      if (node.layer > 0) expect(graph.edges.some((edge) => edge.to === node.id)).toBe(true)
    }
  })

  it('finds the same best weight as brute force from every state', () => {
    for (const node of graph.nodes) {
      const best = Math.max(...enumerate(node.id).map((path) => pathWeight(graph, path)))
      expect(pathWeight(graph, bestPathFrom(graph, node.id))).toBe(best)
    }
  })

  it('marks the predecessor on a truly best way in', () => {
    const waysInto = (id: number): number[][] => {
      const from = graph.edges.filter((edge) => edge.to === id).map((edge) => edge.from)
      return from.length === 0 ? [[id]] : from.flatMap((source) => waysInto(source).map((path) => [...path, id]))
    }
    for (const node of graph.nodes) {
      const incoming = incomingOf(graph, node.id)
      if (node.layer === 0) {
        expect(incoming).toEqual([])
        continue
      }
      expect(incoming.filter((source) => source.chosen)).toHaveLength(1)
      const ways = waysInto(node.id)
      const best = Math.max(...ways.map((path) => pathWeight(graph, path)))
      const via = incoming.find((source) => source.chosen)!.from
      expect(Math.max(...ways.filter((path) => path.at(-2) === via).map((path) => pathWeight(graph, path)))).toBe(best)
    }
  })

  it('solves the small chain, product and merge order used by the sculptures', () => {
    const chain = jumpChain([2, 1, 9, 3, 1, 7])
    expect(chain.value).toEqual([2, 3, 12, 15, 16, 23])
    expect(chain.path).toEqual([0, 1, 2, 3, 4, 5])
    expect(matrixProduct([[1, 2], [3, 4]], [[0, 1], [1, 1]])).toEqual([[2, 3], [4, 7]])
    expect(mergeOrder((left) => left, 3)).toEqual([
      { left: 1, split: 1, right: 2 },
      { left: 0, split: 0, right: 2 },
    ])
  })
})
