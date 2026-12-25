import { between, list } from '../console/random.ts'
import type { WordPair } from './WordPairPanel.tsx'

/** 隨機的一對：從源串出發改個一兩處，才看得出哪些字留下來。 */
export function randomWords(): WordPair {
  const pool = 'aceiolnrst'
  const letter = () => pool[between(0, pool.length - 1)]
  const a = list(between(4, 6), letter)
  const b = a.slice()
  b[between(0, b.length - 1)] = letter()
  b.splice(between(0, b.length - 1), 1)
  if (Math.random() < 0.5) b.splice(between(0, b.length), 0, letter())
  return { a: a.join(''), b: b.join('') }
}
