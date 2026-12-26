import type { TagSide } from './diagrams/layoutTags.ts'

/**
 * 主視覺與插圖裡每個可點零件的來歷。數值全部由演算法算出，場景只引用同一份輸入，
 * 所以卡片上的算式不可能和畫面各說各話。編號就是場景裡零件的編號。
 */
export interface StageNode {
  name: string
  value?: string
  meaning: string
  /** 先寫關係式，再寫代入數字的一行。 */
  formulas: string[]
  sources: StageSource[]
  link?: { to: string; label: string }
  /** 文章圖裡貼著這個零件的網頁文字。 */
  tag?: { text: string; side: TagSide; tone?: 'source' | 'chosen' | 'invalid' | 'accent' }
}

export interface StageSource {
  id: number
  note: string
  chosen: boolean
}

export const node = (name: string, value: string | number | undefined, meaning: string, formulas: string[] = [], sources: StageSource[] = []): StageNode => ({
  name,
  ...(value === undefined ? {} : { value: String(value) }),
  meaning,
  formulas,
  sources,
})
export const from = (id: number, note: string, chosen = true): StageSource => ({ id, note, chosen })
export const add = (values: readonly number[]) => values.map((value, i) => (i > 0 && value < 0 ? `(${value})` : String(value))).join(' + ')
export const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
export const range = (count: number, start = 0) => Array.from({ length: count }, (_, i) => i + start)

export type Tag = NonNullable<StageNode['tag']>
export const tagged = (base: StageNode, text: string, side: Tag['side'] = 'on', tone?: Tag['tone']): StageNode =>
  ({ ...base, tag: { text, side, ...(tone ? { tone } : {}) } })

/** 貼在零件旁的短標籤。 */
export const nodeLabel = ({ name, value }: StageNode) => (value === undefined ? name : `${name} = ${value}`)

const CALCULATES = /[+\-−×÷*/·(<>≤≥^]/

/** 卡片已經寫了名稱、數值與來源；只把這些再抄一遍的算式不重複列出，真的在計算的才留。 */
export const cardFormulas = ({ value, formulas, sources }: StageNode) => formulas.filter((formula) => {
  if (sources.some(({ note }) => note === formula)) return false
  const parts = formula.replace(/^= /, '').split(' = ')
  if (parts.at(-1) !== value || parts.some((part) => CALCULATES.test(part))) return true
  return parts.slice(1, -1).some((part) => !sources.some(({ note }) => note.includes(part)))
})
