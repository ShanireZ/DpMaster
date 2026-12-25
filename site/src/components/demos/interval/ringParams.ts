import type { ConsoleExample } from '../console/DemoConsole.tsx'
import { between, list } from '../console/random.ts'

export const RING_EXAMPLES: ConsoleExample<number[]>[] = [
  { name: '绕过首尾更省', value: [3, 9, 3, 4] },
  { name: '首尾都很小', value: [1, 12, 9, 1] },
  { name: '每堆一样多', value: [5, 5, 5, 5] },
  { name: '三堆', value: [2, 7, 4] },
]

export const randomRing = () => list(between(3, 4), () => between(1, 15))
