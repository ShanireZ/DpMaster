import { between, list } from '../console/random.ts'
import type { TreeShape } from '../console/ShapeField.tsx'
import type { Edge } from './rerootSolver.ts'

/** 換根各演示共用的幾種樹形。 */
export const SHAPES: TreeShape[] = [
  { id: 'bushy', label: '分叉树', parents: [-1, 0, 0, 1, 1, 2, 2] },
  { id: 'chain', label: '一条链', parents: [-1, 0, 1, 2, 3, 4] },
  { id: 'branch', label: '链上分枝', parents: [-1, 0, 1, 2, 3, 2, 5, 1] },
  { id: 'star', label: '星形', parents: [-1, 0, 0, 0, 0, 0] },
  { id: 'lopsided', label: '一边深', parents: [-1, 0, 0, 1, 1, 3, 2, 2] },
]
export const shapeOf = (id: string) => SHAPES.find((shape) => shape.id === id)!.parents

export const edgesOf = (parents: readonly number[]): Edge[] => parents.flatMap((u, v): Edge[] => (u < 0 ? [] : [{ u, v }]))

export const randomShape = () => SHAPES[between(0, SHAPES.length - 1)].parents
export const randomPeople = (count: number) => list(count, () => between(1, 6))
