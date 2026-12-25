import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'

export const EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '高低交错', value: [2, 1, 5, 3, 6, 4, 8, 9, 7] },
  { name: '本来就升序', value: [1, 2, 3, 4, 5, 6] },
  { name: '一路下降', value: [7, 5, 4, 3, 1] },
  { name: '有相同的数', value: [3, 3, 5, 5, 4, 6] },
]

export const random = () => list(between(6, 10), () => between(1, 20))
