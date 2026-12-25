import { NumberTable } from '../console/fields.tsx'

/** 按中序排開的節點分數：3 到 5 個。 */
export function ScorePanel({ scores, selected, onSelect, onChange }: {
  scores: number[]
  selected: number | null
  onSelect: (node: number | null) => void
  onChange: (scores: number[]) => void
}) {
  return (
    <NumberTable
      label="按中序排开的节点"
      unit="节点"
      columns={[{ key: 'score', label: '分数', min: 1, max: 30 }]}
      rows={scores.map((score) => ({ score }))}
      selected={selected}
      onSelect={onSelect}
      onChange={(rows) => onChange(rows.map(({ score }) => score))}
      create={() => ({ score: 3 })}
      minRows={3}
      maxRows={5}
    />
  )
}
