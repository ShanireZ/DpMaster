import { NumberTable } from '../console/fields.tsx'

/** 一排石子的參數：每堆一列，3 到 5 堆。 */
export function StonePanel({ stones, selected, onSelect, onChange }: {
  stones: number[]
  selected: number | null
  onSelect: (pile: number | null) => void
  onChange: (stones: number[]) => void
}) {
  return (
    <NumberTable
      label="一排石子"
      unit="堆"
      names={stones.map((_, i) => String(i + 1))}
      columns={[{ key: 'a', label: '石子数 a', min: 1, max: 30 }]}
      rows={stones.map((a) => ({ a }))}
      selected={selected}
      onSelect={onSelect}
      onChange={(rows) => onChange(rows.map(({ a }) => a))}
      create={() => ({ a: 3 })}
      minRows={3}
      maxRows={5}
    />
  )
}
