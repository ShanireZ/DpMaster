import { NumberTable } from '../console/fields.tsx'

/** 環上的石堆：每堆一列，3 到 4 堆。 */
export function RingPanel({ label, stones, selected, onSelect, onChange }: {
  label: string
  stones: number[]
  selected: number | null
  onSelect: (pile: number | null) => void
  onChange: (stones: number[]) => void
}) {
  return (
    <NumberTable
      label={label}
      unit="堆"
      names={stones.map((_, i) => String(i + 1))}
      columns={[{ key: 'a', label: '石子数 a', min: 1, max: 20 }]}
      rows={stones.map((a) => ({ a }))}
      selected={selected}
      onSelect={onSelect}
      onChange={(rows) => onChange(rows.map(({ a }) => a))}
      create={() => ({ a: 3 })}
      minRows={3}
      maxRows={4}
    />
  )
}
