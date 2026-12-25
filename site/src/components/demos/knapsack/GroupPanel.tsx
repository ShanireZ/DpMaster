import { Plus } from 'lucide-react'
import { NumberTable, RangeField } from '../console/fields.tsx'
import { fit } from './fit.ts'
import { flatIndex } from './groupSolver.ts'
import type { GroupParams } from './groupParams.ts'

/** 每組一張小表；刪掉一組的最後一件，這一組就不見了。 */
export function GroupPanel({ value: { groups, cap }, selected, onSelect, onChange }: {
  value: GroupParams
  /** 全部組攤平之後的編號。 */
  selected: number | null
  onSelect: (id: number | null) => void
  onChange: (value: GroupParams) => void
}) {
  return (
    <>
      {groups.map((group, g) => {
        const start = flatIndex(groups, g, 0)
        const inside = selected !== null && selected >= start && selected < start + group.length
        return (
          <NumberTable
            key={g}
            label={`组 ${g + 1}（至多选一件）`}
            unit="物品"
            names={group.map((_, k) => `${start + k + 1}`)}
            columns={[
              { key: 'w', label: '重量 w', min: 1, max: cap },
              { key: 'v', label: '价值 v', min: 1, max: 30 },
            ]}
            rows={group}
            selected={inside ? selected - start : null}
            onSelect={(k) => onSelect(k === null ? null : start + k)}
            onChange={(next) => onChange({ cap, groups: groups.map((old, i) => (i === g ? next : old)).filter((one) => one.length > 0) })}
            create={() => ({ w: 2, v: 3 })}
            minRows={groups.length > 1 ? 0 : 1}
            maxRows={3}
          />
        )
      })}
      {groups.length < 3 && (
        <button type="button" className="demo-field__add" onClick={() => onChange({ cap, groups: [...groups, [{ w: 2, v: 3 }]] })}>
          <Plus size={15} aria-hidden="true" /> 加一组
        </button>
      )}
      <RangeField label="背包容量 W" value={cap} min={2} max={10} onChange={(next) => onChange({ cap: next, groups: groups.map((group) => fit(group, next)) })} />
    </>
  )
}
