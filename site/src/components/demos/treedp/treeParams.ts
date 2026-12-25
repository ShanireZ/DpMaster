import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'
import type { TreeShape } from '../console/ShapeField.tsx'

/** 樹形各演示共用的樹；節點 1 是根，父親的編號一定比孩子小。 */
export const SHAPES: TreeShape[] = [
  { id: 'binary', label: '二叉', parents: [-1, 0, 0, 1, 1] },
  { id: 'uneven', label: '一边多一层', parents: [-1, 0, 0, 1, 1, 2] },
  { id: 'wide', label: '根有三个孩子', parents: [-1, 0, 0, 0, 1, 1] },
  { id: 'tail', label: '右下多一支', parents: [-1, 0, 0, 0, 1] },
  { id: 'chain', label: '一条链', parents: [-1, 0, 1, 2, 3] },
  { id: 'star', label: '星形', parents: [-1, 0, 0, 0, 0, 0] },
]
export const shapeOf = (id: string) => SHAPES.find((shape) => shape.id === id)!.parents
export const shapeId = (parents: readonly number[]) => SHAPES.find((shape) => shape.parents.join() === parents.join())?.id ?? null

export interface WeightedTree {
  parents: readonly number[]
  weights: number[]
}
/** 換樹形時點數可能變：多的補 fill，少的截掉。 */
export const refit = ({ weights }: WeightedTree, parents: readonly number[]): WeightedTree => ({ parents, weights: parents.map((_, i) => weights[i] ?? 3) })
export const randomTree = (most: number): WeightedTree => {
  const { parents } = SHAPES[between(0, SHAPES.length - 1)]
  return { parents, weights: list(parents.length, () => between(1, most)) }
}

export const CHAIN_EXAMPLES: ConsoleExample<WeightedTree>[] = [
  { name: '在根拐弯', value: { parents: shapeOf('uneven'), weights: [2, 3, 4, 5, 1, 6] } },
  { name: '不经过根', value: { parents: shapeOf('uneven'), weights: [1, 2, 1, 9, 8, 1] } },
  { name: '一条链到底', value: { parents: shapeOf('chain'), weights: [3, 1, 4, 1, 5] } },
  { name: '星形取最大两个', value: { parents: shapeOf('star'), weights: [1, 7, 3, 9, 2, 4] } },
]

export const GUARD_EXAMPLES: ConsoleExample<WeightedTree>[] = [
  { name: '根加一片叶子', value: { parents: shapeOf('tail'), weights: [5, 3, 4, 6, 2] } },
  { name: '根太贵', value: { parents: shapeOf('tail'), weights: [20, 3, 2, 2, 9] } },
  { name: '链上隔两个放', value: { parents: shapeOf('chain'), weights: [4, 2, 5, 2, 4] } },
  { name: '星形只守中间', value: { parents: shapeOf('star'), weights: [6, 2, 3, 2, 4, 3] } },
]

export const JOINT_EXAMPLES: ConsoleExample<WeightedTree>[] = [
  { name: '两个中间点', value: { parents: shapeOf('wide'), weights: [5, 3, 2, 4, 6, 1] } },
  { name: '星形，全靠中间', value: { parents: shapeOf('star'), weights: [1, 2, 3, 4, 5, 6] } },
  { name: '一条链', value: { parents: shapeOf('chain'), weights: [2, 9, 4, 1, 6] } },
]

export interface AppleTree {
  parents: readonly number[]
  /** 連向父親的那條枝上有幾個蘋果；根沒有這條枝，固定 0。 */
  apples: number[]
  keep: number
}
export const APPLE_EXAMPLES: ConsoleExample<AppleTree>[] = [
  { name: '课文的苹果树', value: { parents: shapeOf('binary'), apples: [0, 2, 5, 3, 4], keep: 3 } },
  { name: '好果子在深处', value: { parents: shapeOf('binary'), apples: [0, 1, 6, 9, 8], keep: 2 } },
  { name: '一条链，只能连着留', value: { parents: shapeOf('chain'), apples: [0, 1, 1, 9, 2], keep: 3 } },
  { name: '根有三个孩子', value: { parents: shapeOf('wide'), apples: [0, 2, 7, 4, 9, 3], keep: 3 } },
]
