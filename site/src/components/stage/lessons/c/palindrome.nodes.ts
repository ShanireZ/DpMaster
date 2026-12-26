import { alignPalindrome, normalizePalindromeInput, pickPalindrome, solvePalindromeInsertion, solvePalindromeLps } from '../../../../algorithms/palindrome/index.ts'
import { from, node, tagged } from '../../nodeKit.ts'
import type { StageNode } from '../../nodeKit.ts'

export const DATA = {
  /** 頁首用棋形代替字母：對稱位置的棋形一樣。 */
  mirror: [0, 1, 2, 3, 2, 1, 0],
  word: 'character',
  source: 'abcda',
}

export function picked(word: string): number[] {
  const chars = normalizePalindromeInput(word)
  return pickPalindrome(chars, solvePalindromeLps(chars).table)
}
export const pairs = (ids: readonly number[]) => Array.from({ length: Math.floor(ids.length / 2) }, (_, k) => [ids[k], ids[ids.length - 1 - k]] as const)

export const origins = (source: string) => ({ palindrome: solvePalindromeInsertion(source).palindrome, from: alignPalindrome(source) })

function top(): StageNode[] {
  const { mirror } = DATA
  const n = mirror.length
  const middle = (n - 1) / 2
  return [
    ...mirror.map((_, i) => node(`第 ${i + 1} 个字`, undefined, i === middle ? '正中间的一个，自己就是回文。' : `和第 ${n - i} 个字相同，两两对称。`)),
    node('中心', 1, '一个字自成回文，长度是 1。', ['dp[i][i] = 1'], [from(middle, '正中间的字')]),
    ...Array.from({ length: middle }, (_, k) => {
      const [i, j] = [middle - k - 1, middle + k + 1]
      return node(`第 ${i + 1} 到第 ${j + 1} 个字`, 3 + 2 * k, '两端相同，裹在里层的外面，长度加 2。', [`${1 + 2 * k} + 2 = ${3 + 2 * k}`], [from(n + k, `里层长 ${1 + 2 * k}`), from(i, '左端'), from(j, '右端')])
    }),
  ]
}

function setup(): StageNode[] {
  const { word } = DATA
  const ids = picked(word)
  const text = ids.map((i) => word[i]).join('')
  return [
    ...[...word].map((char, i) => tagged(node(`s[${i + 1}]`, char, ids.includes(i) ? '留在回文子序列里。' : '跳过，不影响其他字的顺序。'), char, 'on', ids.includes(i) ? 'chosen' : undefined)),
    tagged(node('最长回文子序列', text, '从两端向内两两相同，中间那个不用配对。', [`长度 = ${ids.length}`], ids.map((i) => from(i, `s[${i + 1}] = ${word[i]}`))), `${text}，长 ${ids.length}`, 'up', 'accent'),
  ]
}

function collapse(): StageNode[] {
  return [
    tagged(node('里层 dp[i+1][j−1]', undefined, '两端都拿掉，里面这段的最长回文。'), '里层', 'on'),
    tagged(node('两端相同', undefined, '把这一对裹在里层外面，长度加 2。', ['dp[i][j] = dp[i+1][j−1] + 2'], [from(0, '里层的长度')]), '里层 + 2', 'up', 'chosen'),
    tagged(node('丢左端 dp[i+1][j]', undefined, '左端的字不要，看剩下的。'), '丢左端', 'on'),
    tagged(node('丢右端 dp[i][j−1]', undefined, '右端的字不要，看剩下的。'), '丢右端', 'on'),
    tagged(node('两端不同', undefined, '两端不可能同时留下，至少丢一个，取较长的。', ['dp[i][j] = max(dp[i+1][j], dp[i][j−1])'], [from(2, '丢左端'), from(3, '丢右端')]), '取较长的', 'up', 'chosen'),
  ]
}

function insert(): StageNode[] {
  const { source } = DATA
  const { palindrome, from: spots } = origins(source)
  const { lps, insertCount } = solvePalindromeInsertion(source)
  const n = source.length
  const fresh = spots.flatMap((spot, i) => (spot === null ? [i] : []))
  return [
    ...[...source].map((char, i) => tagged(node(`原串第 ${i + 1} 个字`, char, '原来就有，顺序不变。'), char, 'on')),
    ...[...palindrome].map((char, i) => {
      const spot = spots[i]
      return tagged(spot === null
        ? node('新插入的字', char, `补上第 ${palindrome.length - i} 个字的镜像。`, [], [from(n + palindrome.length - 1 - i, `对称的 ${char}`)])
        : node(`第 ${i + 1} 个字`, char, '从原串照搬下来。', [], [from(spot, `原串第 ${spot + 1} 个字`)]), char, 'on', spot === null ? 'source' : undefined)
    }),
    tagged(node('最少插入', insertCount, '落单的字各补一个镜像。', [`${n} − ${lps} = ${insertCount}`], fresh.map((i) => from(n + i, `补上的 ${palindrome[i]}`))), `补 ${insertCount} 个`, 'down', 'accent'),
  ]
}

export const NODES = { top, setup, collapse, insert }
