import type { Arrow, CellState, Frame, VizModel } from '../../dp-engine/types.ts'
import { key } from '../../dp-engine/types.ts'
import type { BarTone, StageProp } from '../../stage/stageTypes.ts'
import { normalizePalindromeInput, pickPalindrome } from '../../../algorithms/palindrome/index.ts'
import { recordPalindromeInsertion, recordPalindromeLps } from '../../../algorithms/palindrome/internal.ts'

function settled(table: (number | null)[][]): Record<string, CellState> {
  const states: Record<string, CellState> = {}
  for (let row = 0; row < table.length; row++) {
    for (let column = row; column < table.length; column++) {
      if (table[row][column] !== null) states[key(row, column)] = 'settled'
    }
  }
  return states
}

export function normalize(raw: string): string[] {
  return normalizePalindromeInput(raw)
}

export function palindromeLps(chars: string[]): VizModel {
  const run = recordPalindromeLps(chars)
  const n = chars.length
  const table = Array.from({ length: n }, () => Array<number | null>(n).fill(null))
  for (let index = 0; index < n; index++) table[index][index] = 1
  const snapshot = () => table.map((row) => row.slice())
  const row = (tone: (i: number) => BarTone | undefined, links: [number, number][] = []): StageProp => ({
    kind: 'bars',
    items: chars.map((char, i) => ({ text: char, high: 0, tone: tone(i) })),
    links: links.map(([from, to]) => ({ from, to, tone: 'chosen' })),
  })
  const frames: Frame[] = [{
    values: snapshot(),
    states: settled(table),
    prop: row(() => undefined),
    caption: '<b>对角线（区间长度 1）</b>：单个字符自己就是回文，dp[i][i]=1。',
    formula: 'dp[i][i]=1',
  }]
  for (const event of run.events) {
    table[event.left][event.right] = event.value
    const states = settled(table)
    const arrows: Arrow[] = []
    const [from, to] = [event.left + 1, event.right + 1]
    let caption: string
    let formula: string
    if (event.matched) {
      if (event.right - event.left > 1) {
        states[key(event.left + 1, event.right - 1)] = 'chosen'
        arrows.push({ from: { r: event.left + 1, c: event.right - 1 }, to: { r: event.left, c: event.right }, kind: 'chosen' })
      }
      caption = `区间 <b>[${from},${to}]</b> 两端相同，把这一对放在内层回文外面：${event.inner}+2=<b>${event.value}</b>。`
      formula = `dp[${from}][${to}]=${event.inner}+2=${event.value}`
    } else {
      const source = event.source === 'left'
        ? { r: event.left + 1, c: event.right }
        : { r: event.left, c: event.right - 1 }
      states[key(source.r, source.c)] = 'chosen'
      arrows.push({ from: source, to: { r: event.left, c: event.right }, kind: 'chosen' })
      caption = `区间 <b>[${from},${to}]</b> 两端不同：丢左端得 ${event.dropLeft}，丢右端得 ${event.dropRight}，取较大的 <b>${event.value}</b>。`
      formula = `dp[${from}][${to}]=\\max(${event.dropLeft},\\ ${event.dropRight})=${event.value}`
    }
    states[key(event.left, event.right)] = 'current'
    const [i, j] = [event.left, event.right]
    const kept = event.matched ? [i + 1, j - 1] : event.source === 'left' ? [i + 1, j] : [i, j - 1]
    const prop = row(
      (k) => (k < i || k > j ? 'ghost' : k >= kept[0] && k <= kept[1] ? 'source' : event.matched ? 'chosen' : 'current'),
      event.matched ? [[i, j]] : [],
    )
    frames.push({ values: snapshot(), states, arrows, active: { r: event.left, c: event.right }, prop, caption, formula })
  }
  const finalStates = settled(table)
  if (n > 0) finalStates[key(0, n - 1)] = 'chosen'
  const picked = pickPalindrome(chars, run.result.table)
  const kept = new Set(picked)
  frames.push({
    values: snapshot(),
    states: finalStates,
    prop: row((i) => (kept.has(i) ? 'chosen' : 'ghost'), picked.slice(0, picked.length >> 1).map((from, k) => [from, picked[picked.length - 1 - k]])),
    caption: `整串 ${chars.join('')} 的最长回文子序列长度是 <b>${run.result.length}</b>，亮起的 <b>${picked.map((i) => chars[i]).join('')}</b> 就是其中一条。`,
    formula: `dp[1][${n}]=${run.result.length}`,
  })
  return {
    rows: n,
    cols: n,
    cell: 42,
    rowHeaderLabels: chars.map((char, index) => `i=${index + 1}·${char}`),
    colHeaderLabels: chars.map((char, index) => `j=${index + 1}·${char}`),
    frames,
  }
}

export interface InsertStep {
  i: number
  j: number
  matched: boolean
  insertChar?: string
  insertSide?: 'left' | 'right'
  built: string
}

export interface InsertResult {
  chars: string[]
  insertCount: number
  lps: number
  palindrome: string
  steps: InsertStep[]
}

export function palindromeInsert(raw: string): InsertResult {
  const run = recordPalindromeInsertion(raw)
  const steps = run.events.map((event): InsertStep => ({
    i: event.left,
    j: event.right,
    matched: event.type === 'matched',
    insertChar: event.insertChar,
    insertSide: event.insertSide,
    built: event.built,
  }))
  return { ...run.result, steps }
}
