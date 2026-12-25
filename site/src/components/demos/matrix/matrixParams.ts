import { companionMatrix, multiplyMatrix } from '../../../algorithms/matrix-power/index.ts'
import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'

/** 斐波那契的一步。 */
export const FIBONACCI = [[1, 1], [1, 0]]

export const POWER_EXAMPLES: ConsoleExample<number>[] = [
  { name: '13 = 1101₂', value: 13 },
  { name: '只有一个 1', value: 16 },
  { name: '每一位都是 1', value: 15 },
  { name: '小一点', value: 5 },
]

export const RECURRENCE_EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '跳过一项', value: [1, 0, 1] },
  { name: '斐波那契', value: [1, 1] },
  { name: '前三项都加', value: [1, 1, 1] },
  { name: '带系数', value: [2, 1] },
]

export const randomCoef = () => {
  const coef = list(between(2, 4), () => between(0, 2))
  // 最遠的一項係數不能是 0，否則階數就少了。
  return [...coef.slice(0, -1), between(1, 2)]
}

/** 推進幾步給人看。 */
export const ADVANCES = 6

/** 前 k 項都從 1 出發，每一步都用同一個矩陣。 */
export function advanceStates(coef: readonly number[]) {
  const matrix = companionMatrix(coef)
  const states = [coef.map(() => 1)]
  for (let i = 0; i < ADVANCES; i++) states.push(multiplyMatrix(matrix, states[i].map((value) => [value])).map(([value]) => value))
  return { matrix, states }
}
