import { SECOND_STRING } from '../../stage/stageTypes.ts'
import { TileField } from '../console/fields.tsx'

export interface WordPair { a: string; b: string }

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
const MOST = 6

/** 源串與目標串各一排字牌，兩串共用同一個選取。 */
export function WordPairPanel({ value, selected, onSelect, onChange }: {
  value: WordPair
  selected: number | null
  onSelect: (id: number | null) => void
  onChange: (value: WordPair) => void
}) {
  const row = (key: 'a' | 'b', label: string, offset: number) => {
    const text = value[key]
    const put = (next: string) => onChange({ ...value, [key]: next })
    const swap = (i: number, letter: string) => put(text.slice(0, i) + letter + text.slice(i + 1))
    const inside = selected !== null && selected >= offset && selected < offset + text.length
    return (
      <TileField
        label={label}
        tiles={text.split('')}
        selected={inside ? selected - offset : null}
        onSelect={(i) => onSelect(i === null ? null : i + offset)}
        onType={(i, typed) => {
          const letter = typed.toLowerCase()
          if (!LETTERS.includes(letter)) return `只用英文字母，已保留 ${text[i]}`
          swap(i, letter)
          return null
        }}
        onStep={(i, direction) => swap(i, LETTERS[(LETTERS.indexOf(text[i]) + direction + LETTERS.length) % LETTERS.length])}
        onAdd={text.length < MOST ? () => put(`${text}a`) : undefined}
        onRemove={text.length > 1 ? (i) => {
          onSelect(null)
          put(text.slice(0, i) + text.slice(i + 1))
        } : undefined}
      />
    )
  }
  return (
    <>
      {row('a', '源串 A', 0)}
      {row('b', '目标串 B', SECOND_STRING)}
    </>
  )
}
