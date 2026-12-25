import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'

export const SCORE_EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '分数最低的当根', value: [5, 7, 1, 2, 10] },
  { name: '分数都一样', value: [3, 3, 3, 3, 3] },
  { name: '越往右越大', value: [1, 2, 4, 8, 16] },
  { name: '三个节点', value: [6, 1, 6] },
]

export const randomScores = () => list(between(4, 5), () => between(1, 12))
