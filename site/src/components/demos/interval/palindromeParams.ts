import { between, list } from '../console/random.ts'

/** 隨機的一串：先造一個回文，再換掉一兩個字，才有對稱可找。 */
export function randomWord(): string {
  const half = list(between(2, 4), () => 'abcde'[between(0, 4)])
  const word = [...half, ...(Math.random() < 0.5 ? ['x'] : []), ...half.toReversed()].slice(0, 8)
  word[between(0, word.length - 1)] = 'abcde'[between(0, 4)]
  return word.join('')
}
