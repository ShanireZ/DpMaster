import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'

export const STONE_EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '四堆石子', value: [7, 6, 5, 4] },
  { name: '先合最小的会输', value: [6, 4, 4, 6] },
  { name: '每堆一样多', value: [4, 4, 4, 4] },
  { name: '中间特别重', value: [2, 3, 20, 3, 2] },
]

export const randomStones = () => list(between(4, 5), () => between(1, 15))
