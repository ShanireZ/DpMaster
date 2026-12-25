import { NumberTable } from '../console/fields.tsx'
import { ShapeField } from '../console/ShapeField.tsx'
import { refit, shapeId, SHAPES } from './treeParams.ts'
import type { WeightedTree } from './treeParams.ts'

/** 樹形加一欄點上的數：直徑、警衛與聯合權值共用。 */
export function WeightPanel({ label, column, most, value, selected, onSelect, onChange }: {
  label: string
  column: string
  most: number
  value: WeightedTree
  selected: number | null
  onSelect: (id: number | null) => void
  onChange: (next: WeightedTree) => void
}) {
  return (
    <>
      <ShapeField shapes={SHAPES} value={shapeId(value.parents)} onChange={(shape) => onChange(refit(value, shape.parents))} />
      <NumberTable
        label={label}
        unit="节点"
        names={value.weights.map((_, i) => String(i + 1))}
        columns={[{ key: 'w', label: column, min: 1, max: most }]}
        rows={value.weights.map((w) => ({ w }))}
        selected={selected}
        onSelect={onSelect}
        onChange={(rows) => onChange({ ...value, weights: rows.map(({ w }) => w) })}
      />
    </>
  )
}
