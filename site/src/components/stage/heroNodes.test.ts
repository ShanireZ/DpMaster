import { describe, expect, it } from 'vitest'
import { bestInto, bestPathTo, homeGraph, pathWeight } from './heroModels.ts'
import { FAMILY_NODES, homeNodes, LESSON_NODES } from './heroNodes.ts'
import { trail } from './trail.ts'
import { DIAGRAM_NODES } from './diagrams/diagramNodes.ts'
import type { StageNode } from './heroNodes.ts'

const LESSON_FILES = import.meta.glob<Record<string, () => StageNode[]>>('./lessons/*/*.nodes.ts', { eager: true, import: 'NODES' })

const SETS: [string, StageNode[]][] = [
  ['home', homeNodes()],
  ...Object.entries(FAMILY_NODES).map(([id, build]): [string, StageNode[]] => [`family ${id}`, build()]),
  ...Object.entries(LESSON_NODES).map(([id, build]): [string, StageNode[]] => [`lesson ${id}`, build()]),
  ...Object.entries(DIAGRAM_NODES).map(([id, build]): [string, StageNode[]] => [`diagram ${id}`, build()]),
  ...Object.entries(LESSON_FILES).flatMap(([path, sets]) => Object.entries(sets).map(([name, build]): [string, StageNode[]] => [`${path.slice('./lessons/'.length, -'.nodes.ts'.length)}/${name}`, build()])),
]

/** 只含數字與 + − × max min 的算式；其他（帶變數名、位元字串）回傳 null。 */
function evaluate(text: string): number | null {
  const tokens = text.match(/max|min|\d+|[+\-−×(),]|\S/g) ?? []
  if (!/\d/.test(text) || tokens.some((token) => !/^(?:max|min|\d+|[+\-−×(),])$/.test(token))) return null
  let at = 0
  const atom = (): number => {
    const token = tokens[at++]
    if (token === '-' || token === '−') return -atom()
    if (token === 'max' || token === 'min') {
      const values: number[] = []
      do {
        at++
        values.push(total())
      } while (tokens[at] === ',')
      at++
      return token === 'max' ? Math.max(...values) : Math.min(...values)
    }
    if (token === '(') {
      const value = total()
      at++
      return value
    }
    return Number(token)
  }
  const product = (): number => {
    let value = atom()
    while (tokens[at] === '×') {
      at++
      value *= atom()
    }
    return value
  }
  const total = (): number => {
    let value = product()
    while (tokens[at] !== undefined && '+-−'.includes(tokens[at])) value += tokens[at++] === '+' ? product() : -product()
    return value
  }
  return total()
}

describe('stage nodes', () => {
  it('covers every page top and diagram', () => {
    expect(SETS.length).toBe(38 + Object.values(LESSON_FILES).flatMap(Object.keys).length)
    for (const [, nodes] of SETS) expect(nodes.length).toBeGreaterThan(2)
  })

  it.each(SETS)('%s: every source points at another node and tracing back always ends', (_, nodes) => {
    nodes.forEach((node, id) => {
      expect(node.name && node.meaning).toBeTruthy()
      const ids = node.sources.map((source) => source.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const source of node.sources) {
        expect(nodes[source.id], `${node.name} -> ${source.id}`).toBeDefined()
        expect(source.id).not.toBe(id)
        expect(source.note).not.toMatch(/undefined|null|NaN/)
      }
      expect([node.name, node.value, node.meaning, ...node.formulas].join()).not.toMatch(/undefined|null|NaN/)
      // 被選的來源不繞回自己。
      for (const source of node.sources.filter((candidate) => candidate.chosen)) expect(trail(nodes, source.id).has(id)).toBe(false)
    })
  })

  it.each(SETS)('%s: the arithmetic on every card is right', (_, nodes) => {
    let checked = 0
    for (const node of nodes) {
      for (const formula of node.formulas) {
        const values = formula.split(' = ').flatMap((part) => part.split(/^= /)).map(evaluate).filter((value) => value !== null)
        if (values.length < 2) continue
        checked++
        expect(new Set(values).size, `${node.name}: ${formula}`).toBe(1)
      }
    }
    const spoken = nodes.some((node) => node.formulas.some((formula) => /^= /.test(formula)))
    if (spoken) expect(checked).toBeGreaterThan(0)
  })

  it('ends the numbers line on the value the card shows', () => {
    const [, home] = SETS[0]
    for (const node of home) if (node.formulas[1]) expect(node.formulas[1].endsWith(` = ${node.value}`)).toBe(true)
    for (const id of ['c/stone', 'a/01', 'd/grid'] as const) {
      for (const node of LESSON_NODES[id]()) if (node.formulas[1]) expect(node.formulas[1].endsWith(` = ${node.value}`), node.name).toBe(true)
    }
  })
})

describe('home states', () => {
  const graph = homeGraph()
  const states = bestInto(graph)

  it('finds the best way in for every state and marks exactly one predecessor', () => {
    const waysInto = (id: number): number[][] => {
      const from = graph.edges.filter((edge) => edge.to === id).map((edge) => edge.from)
      return from.length === 0 ? [[id]] : from.flatMap((source) => waysInto(source).map((path) => [...path, id]))
    }
    for (const node of graph.nodes) {
      const best = Math.max(...waysInto(node.id).map((path) => pathWeight(graph, path)))
      expect(states[node.id].value).toBe(best)
      expect(states[node.id].sources.filter((source) => source.chosen)).toHaveLength(node.layer === 0 ? 0 : 1)
      const path = bestPathTo(states, node.id)
      expect(pathWeight(graph, path)).toBe(best)
      expect(path.at(-1)).toBe(node.id)
    }
  })
})
