import { TileField } from '../console/fields.tsx'

const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'
const MOST = 8

/** 一排字牌，最多 8 個字母或數字。 */
export function PalindromePanel({ word, selected, onSelect, onChange }: {
  word: string
  selected: number | null
  onSelect: (id: number | null) => void
  onChange: (word: string) => void
}) {
  const swap = (i: number, letter: string) => onChange(word.slice(0, i) + letter + word.slice(i + 1))
  return (
    <TileField
      label="字符串 s"
      tiles={word.split('')}
      selected={selected}
      onSelect={onSelect}
      onType={(i, typed) => {
        const letter = typed.toLowerCase()
        if (!LETTERS.includes(letter)) return `只用英文字母或数字，已保留 ${word[i]}`
        swap(i, letter)
        return null
      }}
      onStep={(i, direction) => swap(i, LETTERS[(LETTERS.indexOf(word[i]) + direction + LETTERS.length) % LETTERS.length])}
      onAdd={word.length < MOST ? () => onChange(`${word}a`) : undefined}
      onRemove={word.length > 1 ? (i) => {
        onSelect(null)
        onChange(word.slice(0, i) + word.slice(i + 1))
      } : undefined}
    />
  )
}
