import { ignoreEvents } from '../contracts.ts'
import {
  executePalindromeInsertion,
  executePalindromeLps,
  normalizePalindromeInput as normalizeInput,
} from './internal.ts'

export interface PalindromeLpsResult {
  length: number
  table: number[][]
}

export interface PalindromeInsertionResult {
  chars: string[]
  insertCount: number
  lps: number
  palindrome: string
}

export function normalizePalindromeInput(raw: string): string[] {
  return normalizeInput(raw)
}

export function solvePalindromeLps(chars: readonly string[]): PalindromeLpsResult {
  return executePalindromeLps(chars, ignoreEvents)
}

export function solvePalindromeInsertion(raw: string): PalindromeInsertionResult {
  return executePalindromeInsertion(raw, ignoreEvents)
}

/** 沿著填好的表往內走，挑出一條最長回文子序列的下標。 */
export function pickPalindrome(chars: readonly string[], table: readonly (readonly number[])[]): number[] {
  const walk = (left: number, right: number): number[] => {
    if (left > right) return []
    if (left === right) return [left]
    if (chars[left] === chars[right]) return [left, ...walk(left + 1, right - 1), right]
    return table[left + 1][right] >= table[left][right - 1] ? walk(left + 1, right) : walk(left, right - 1)
  }
  return walk(0, chars.length - 1)
}

/** 補完的回文裡，每個字來自原串第幾格；null 是新插入的。 */
export function alignPalindrome(raw: string): (number | null)[] {
  const head: (number | null)[] = []
  const tail: (number | null)[] = []
  let [left, right] = [0, normalizeInput(raw).length - 1]
  executePalindromeInsertion(raw, ({ type, insertSide }) => {
    head.push(insertSide === 'left' ? null : left)
    tail.unshift(insertSide === 'right' ? null : right)
    if (type === 'matched' || insertSide === 'right') left++
    if (type === 'matched' || insertSide === 'left') right--
  })
  return [...head, ...(left === right ? [left] : []), ...tail]
}
