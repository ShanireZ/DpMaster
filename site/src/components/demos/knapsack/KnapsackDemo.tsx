import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, X } from 'lucide-react'
import DPViz from '../../dp-engine/DPViz'
import { knapsack1D } from './solvers'
import type { Item } from './solvers'
import { KnapsackHero } from './KnapsackHero.tsx'
import './knapsack-demo.css'

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    queueMicrotask(() => setDraft(String(value)))
  }, [value])

  const commit = () => {
    const parsed = Number(draft)
    if (!Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const next = Math.min(max, Math.max(min, Math.trunc(parsed)))
    setDraft(String(next))
    onChange(next)
  }

  return (
    <div>
      <div className="stepper__lab">{label}</div>
      <div className="stepper__row">
        <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`${label} 减`}>
          <Minus size={13} />
        </button>
        <input
          className="stepper__val"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={draft}
          aria-label={`${label} 数值`}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
        <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`${label} 加`}>
          <Plus size={13} />
        </button>
      </div>
    </div>
  )
}

/** 完全背包：每種物品可重複取用，容量正序更新。 */
export default function KnapsackDemo() {
  const [items, setItems] = useState<Item[]>([
    { w: 2, v: 3 },
    { w: 3, v: 5 },
  ])
  const [cap, setCap] = useState(9)
  const model = useMemo(() => knapsack1D(items, cap, 'complete'), [items, cap])
  const modelKey = `${cap}-${items.map((it) => `${it.w}.${it.v}`).join('_')}`

  const setItem = (i: number, patch: Partial<Item>) =>
    setItems((arr) => arr.map((it, k) => (k === i ? { ...it, ...patch } : it)))

  return (
    <div className="kd demo-editor" data-knapsack-variant="complete">
      <KnapsackHero />

      <details className="knapsack-settings" open>
        <summary>自主设计数值</summary>
        <div className="knapsack-settings__body">
          <div className="knapsack-settings__rule">
            <span>完全背包</span>
            <strong>每种物品可重复取用 · 容量正序更新</strong>
          </div>
          <div className="demo-control__toolbar">
            <div>
              <div className="demo-control__group-label">
                物品种类（每种可重复取用，最多 8 种）
              </div>
              <div className="demo-control__items">
                {items.map((it, i) => (
                  <div className="demo-control__item" key={i}>
                    <span className="demo-control__item-i">{i + 1}</span>
                    {items.length > 1 && (
                      <button type="button" className="demo-control__remove" onClick={() => setItems((a) => a.filter((_, k) => k !== i))} aria-label="删除物品">
                        <X size={12} />
                      </button>
                    )}
                    <Stepper label="重量 w" value={it.w} min={1} max={60} onChange={(w) => setItem(i, { w })} />
                    <Stepper label="价值 v" value={it.v} min={1} max={999} onChange={(v) => setItem(i, { v })} />
                  </div>
                ))}
                {items.length < 8 && (
                  <button type="button" className="demo-control__add" onClick={() => setItems((a) => [...a, { w: 2, v: 3 }])}>
                    <Plus size={15} /> 加物品
                  </button>
                )}
              </div>
            </div>
            <div>
              <div className="demo-control__group-label">背包容量（直接输入 1–60）</div>
              <Stepper label="m" value={cap} min={1} max={60} onChange={setCap} />
            </div>
          </div>
        </div>
      </details>

      <DPViz key={modelKey} model={model} />
    </div>
  )
}
