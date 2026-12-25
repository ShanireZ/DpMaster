import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { Plus, X } from 'lucide-react'

/** 每拖動這麼多像素，數字加減一。 */
const DRAG_STEP = 8

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="demo-field">
      <legend>{label}</legend>
      {children}
    </fieldset>
  )
}

/** 填錯的說明。kept 是退回的值；欄位後來換成別的值，這句話就過期了。 */
interface Complaint {
  text: string
  kept: number
}

export interface NumberFieldProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  onFocus?: () => void
  /** 表格裡的錯誤說明由整列統一顯示。 */
  onError?: (complaint: Complaint | null) => void
  errorId?: string
}

/** 可以打字、按上下鍵、或左右拖動的數字。填錯時維持原本的值，並說明原因。 */
export function NumberField({ label, value, min, max, onChange, onFocus, onError, errorId }: NumberFieldProps) {
  const ownId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<Complaint | null>(null)
  const start = useRef(value)
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)

  const complain = (text: string | null) => {
    const complaint = text === null ? null : { text, kept: start.current }
    setError(complaint)
    onError?.(complaint)
  }
  const told = error?.kept === value ? error : null
  const set = (next: number) => {
    const clamped = Math.max(min, Math.min(max, next))
    // 用按鍵或拖動定下的值，就是之後填錯時要退回的值。
    start.current = clamped
    if (clamped !== value) onChange(clamped)
  }
  const type = (text: string) => {
    setDraft(text)
    const typed = text.trim().replace('−', '-')
    const next = Number(typed)
    if (/^-?\d+$/.test(typed) && next >= min && next <= max) {
      complain(null)
      if (next !== value) onChange(next)
      return
    }
    // 還沒打完的空白或負號不算錯；其他情況退回開始編輯前的值。
    complain(typed === '' || (typed === '-' && min < 0) ? null : `请填 ${min}–${max} 的整数，已保留 ${start.current}`)
    if (value !== start.current) onChange(start.current)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[event.key]
    if (step !== undefined) {
      event.preventDefault()
      setDraft(null)
      complain(null)
      set(value + step)
    } else if (event.key === 'Enter') event.currentTarget.blur()
  }
  const onPointerMove = (event: PointerEvent<HTMLInputElement>) => {
    // 在欄位外面放開時收不到事件，改看按鍵狀態。
    if (event.buttons === 0) drag.current = null
    const held = drag.current
    if (!held) return
    const away = event.clientX - held.x
    if (!held.moved && Math.abs(away) < 4) return
    if (!held.moved) {
      held.moved = true
      complain(null)
      onFocus?.()
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    set(held.from + Math.round(away / DRAG_STEP))
  }

  return (
    <>
      <input
        className="demo-number"
        type="text"
        inputMode={min < 0 ? 'text' : 'numeric'}
        autoComplete="off"
        role="spinbutton"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        // 離開之後欄位已經退回正確的值，只剩說明。
        aria-invalid={told !== null && draft !== null}
        aria-describedby={told === null ? undefined : errorId ?? ownId}
        value={draft ?? String(value)}
        onChange={(event) => type(event.target.value)}
        onFocus={(event) => {
          start.current = value
          // 只收掉自己的說明；剛離開的那一格為什麼退回，還要看得到。
          if (error !== null) complain(null)
          event.currentTarget.select()
          onFocus?.()
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={onKeyDown}
        onMouseDown={(event) => {
          // 先不進入編輯：接下來可能是拖動。真的只是點一下，放開時才聚焦。
          if (document.activeElement !== event.currentTarget) event.preventDefault()
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || document.activeElement === event.currentTarget) return
          drag.current = { x: event.clientX, from: value, moved: false }
        }}
        onPointerMove={onPointerMove}
        onPointerCancel={() => { drag.current = null }}
        onClick={(event) => {
          if (drag.current && !drag.current.moved) event.currentTarget.focus()
          drag.current = null
        }}
      />
      {told !== null && !onError && <p className="demo-field__error" id={ownId} role="status">{told.text}</p>}
    </>
  )
}

/** 滑桿加上可以直接打字的數字。 */
export function RangeField({ label, value, min, max, onChange }: Omit<NumberFieldProps, 'onFocus' | 'onError' | 'errorId'>) {
  return (
    <Field label={label}>
      <div className="demo-range">
        <input
          type="range"
          aria-label={`${label}滑块`}
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <NumberField label={label} value={value} min={min} max={max} onChange={onChange} />
      </div>
    </Field>
  )
}

export interface NumberColumn<K extends string> {
  key: K
  label: string
  min: number
  max: number
  /** 這一列不能改這個值時，改顯示這段文字。 */
  fixed?: (row: number) => string | null
}

/** 一列一件的小表：物品、員工、石堆都用它。 */
export function NumberTable<K extends string>({
  label,
  unit,
  names,
  choice,
  columns,
  rows,
  selected,
  onSelect,
  onChange,
  create,
  minRows = rows.length,
  maxRows = rows.length,
}: {
  label: string
  /** 一列叫什麼，例如「物品」。 */
  unit: string
  /** 每列的名字；省略就用編號。 */
  names?: readonly string[]
  /** 每列一個選項，放在名字旁邊。 */
  choice?: { label: string; options: readonly { id: string; label: string }[]; of: (row: number) => string; onChange: (row: number, id: string) => void }
  columns: readonly NumberColumn<K>[]
  rows: readonly Record<K, number>[]
  selected: number | null
  onSelect: (row: number | null) => void
  onChange: (rows: Record<K, number>[]) => void
  create?: () => Record<K, number>
  minRows?: number
  maxRows?: number
}) {
  const errorId = useId()
  const [error, setError] = useState<(Complaint & { row: number; key: K }) | null>(null)
  const nameOf = (row: number) => names?.[row] ?? `${row + 1}`
  return (
    <Field label={label}>
      <table className="demo-numbers" data-choice={choice ? true : undefined}>
        <thead>
          <tr>
            <th scope="col">{unit}</th>
            {columns.map((column) => <th key={column.key} scope="col">{column.label}</th>)}
            {maxRows > minRows && <td className="demo-numbers__end" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} data-selected={selected === i} onPointerDown={() => onSelect(i)}>
              <th scope="row">
                {nameOf(i)}
                {choice && (
                  <select
                    className="demo-choice"
                    aria-label={`${unit} ${nameOf(i)} ${choice.label}`}
                    value={choice.of(i)}
                    onFocus={() => onSelect(i)}
                    onChange={(event) => choice.onChange(i, event.target.value)}
                  >
                    {choice.options.map(({ id, label: text }) => <option key={id} value={id}>{text}</option>)}
                  </select>
                )}
              </th>
              {columns.map((column) => (
                <td key={column.key}>
                  {column.fixed?.(i) ?? <NumberField
                    label={`${unit} ${nameOf(i)} ${column.label}`}
                    value={row[column.key]}
                    min={column.min}
                    max={column.max}
                    errorId={errorId}
                    onError={(told) => setError(told && { ...told, row: i, key: column.key })}
                    onFocus={() => onSelect(i)}
                    onChange={(next) => onChange(rows.map((item, k) => (k === i ? { ...item, [column.key]: next } : item)))}
                  />}
                </td>
              ))}
              {maxRows > minRows && (
                <td>
                  <button
                    type="button"
                    className="demo-numbers__remove"
                    disabled={rows.length <= minRows}
                    aria-label={`删除${unit} ${nameOf(i)}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => {
                      onSelect(null)
                      setError(null)
                      onChange(rows.filter((_, k) => k !== i))
                    }}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {error && rows[error.row]?.[error.key] === error.kept && (
        <p className="demo-field__error" id={errorId} role="status">{unit} {nameOf(error.row)}：{error.text}</p>
      )}
      {create && rows.length < maxRows && (
        <button
          type="button"
          className="demo-field__add"
          onClick={() => {
            onChange([...rows, create()])
            onSelect(rows.length)
          }}
        >
          <Plus size={15} aria-hidden="true" /> 加{unit}
        </button>
      )}
    </Field>
  )
}

/** 一排可以直接改的字牌：打字替換，左右鍵移動，上下鍵換下一個。 */
export function TileField({
  label,
  tiles,
  selected,
  onSelect,
  onType,
  onStep,
  onAdd,
  onRemove,
}: {
  label: string
  tiles: readonly string[]
  selected: number | null
  onSelect: (index: number | null) => void
  /** 換成新字；不接受時回傳原因。 */
  onType: (index: number, text: string) => string | null
  onStep: (index: number, direction: 1 | -1) => void
  onAdd?: () => void
  onRemove?: (index: number) => void
}) {
  const errorId = useId()
  const rowRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<{ text: string; at: number; kept: string } | null>(null)
  const told = error && tiles[error.at] === error.kept ? error.text : null
  const go = (index: number) => rowRef.current?.querySelectorAll('input')[index]?.focus()
  const last = tiles.length - 1

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>, i: number) => {
    const { key } = event
    if (key === 'ArrowLeft' || key === 'ArrowRight') go(i + (key === 'ArrowLeft' ? -1 : 1))
    else if (key === 'ArrowUp' || key === 'ArrowDown') onStep(i, key === 'ArrowUp' ? 1 : -1)
    else if ((key === 'Backspace' || key === 'Delete') && onRemove) {
      onRemove(i)
      go(Math.max(0, i - 1))
    } else return
    event.preventDefault()
    setError(null)
  }

  return (
    <Field label={label}>
      <div className="demo-tiles" ref={rowRef}>
        {tiles.map((tile, i) => (
          <input
            key={i}
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-label={`${label}第 ${i + 1} 个`}
            aria-describedby={told === null ? undefined : errorId}
            data-selected={selected === i}
            value={tile}
            onFocus={(event) => {
              event.currentTarget.select()
              onSelect(i)
            }}
            onChange={(event) => {
              // 新打的字可能落在原本那個字的前面或後面；貼上一整串時也只留一個字。
              const typed = event.target.value.trim()
              const text = (typed.length > 1 && typed.endsWith(tile) ? typed.slice(0, -1) : typed).slice(-1)
              if (!text) return
              const problem = onType(i, text)
              setError(problem === null ? null : { text: problem, at: i, kept: tile })
              if (problem === null && i < last) go(i + 1)
            }}
            onKeyDown={(event) => onKeyDown(event, i)}
          />
        ))}
        {onAdd && (
          <button type="button" aria-label={`${label}加一个`} onClick={onAdd}>
            <Plus size={16} aria-hidden="true" />
          </button>
        )}
        {onRemove && (
          <button type="button" aria-label={`${label}删一个`} onClick={() => onRemove(selected ?? last)}>
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {told && <p className="demo-field__error" id={errorId} role="status">{told}</p>}
    </Field>
  )
}

/** 一串可增減的整數：每格直接填，邊界與說明同 NumberField。 */
export function ListField({ label, values, min, max, least, most, selected, onSelect, onChange, create }: {
  label: string
  values: readonly number[]
  min: number
  max: number
  /** 最少與最多幾個。 */
  least: number
  most: number
  selected: number | null
  onSelect: (index: number | null) => void
  onChange: (values: number[]) => void
  create: () => number
}) {
  const errorId = useId()
  const [error, setError] = useState<(Complaint & { at: number }) | null>(null)
  const out = selected !== null && selected < values.length ? selected : values.length - 1
  return (
    <Field label={label}>
      <div className="demo-list">
        {values.map((value, i) => (
          <div key={i} data-selected={selected === i}>
            <NumberField
              label={`第 ${i + 1} 个`}
              value={value}
              min={min}
              max={max}
              errorId={errorId}
              onError={(told) => setError(told && { ...told, at: i })}
              onFocus={() => onSelect(i)}
              onChange={(next) => onChange(values.map((old, k) => (k === i ? next : old)))}
            />
          </div>
        ))}
        {values.length < most && (
          <button type="button" aria-label="加一个" onClick={() => onChange([...values, create()])}>
            <Plus size={16} aria-hidden="true" />
          </button>
        )}
        {values.length > least && (
          <button
            type="button"
            aria-label={`删掉第 ${out + 1} 个`}
            onClick={() => {
              onSelect(null)
              setError(null)
              onChange(values.filter((_, i) => i !== out))
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {error && values[error.at] === error.kept && <p className="demo-field__error" id={errorId} role="status">{error.text}</p>}
    </Field>
  )
}

/** 小網格：0/1 點一下翻面，權值直接填。方向鍵在格子間移動。 */
export function GridField({
  label,
  cells,
  flips,
  max = 1,
  locked,
  selected,
  onSelect,
  onChange,
}: {
  label: string
  /** 各列長度可以不同，靠左對齊。 */
  cells: readonly (readonly number[])[]
  /** true：0/1，點擊翻面；false：填 0..max。 */
  flips: boolean
  max?: number
  /** 不能翻的格子回傳它的名字。 */
  locked?: (r: number, c: number) => string | null
  selected: number | null
  onSelect: (id: number) => void
  onChange: (cells: number[][]) => void
}) {
  const errorId = useId()
  const gridRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<(Complaint & { r: number; c: number }) | null>(null)
  const cols = Math.max(...cells.map((row) => row.length))
  const put = (r: number, c: number, value: number) =>
    onChange(cells.map((row, i) => row.map((old, j) => (i === r && j === c ? value : old))))
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[event.key]
    if (!flips || move === undefined) return
    event.preventDefault()
    gridRef.current?.querySelectorAll('button')[Number((event.target as HTMLElement).dataset.cell) + move]?.focus()
  }
  return (
    <Field label={label}>
      <div className="demo-grid" ref={gridRef} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 48px))` }} onKeyDown={onKeyDown}>
        {cells.flatMap((row, r) => row.map((value, c) => {
          const id = r * cols + c
          const name = `第 ${r + 1} 行第 ${c + 1} 列`
          const fixed = locked?.(r, c) ?? null
          const place = { gridRow: r + 1, gridColumn: c + 1 }
          return flips ? (
            <button
              type="button"
              key={id}
              data-cell={id}
              data-selected={selected === id}
              aria-pressed={value === 1}
              aria-label={fixed === null ? name : `${name}，${fixed}`}
              aria-disabled={fixed !== null}
              style={place}
              tabIndex={id === (selected !== null && selected < cells.length * cols ? selected : 0) ? 0 : -1}
              onFocus={() => onSelect(id)}
              onClick={() => { if (fixed === null) put(r, c, 1 - value) }}
            >
              {fixed ?? value}
            </button>
          ) : (
            <div key={id} data-selected={selected === id} style={place}>
              <NumberField
                label={name}
                value={value}
                min={0}
                max={max}
                errorId={errorId}
                onError={(told) => setError(told && { ...told, r, c })}
                onFocus={() => onSelect(id)}
                onChange={(next) => put(r, c, next)}
              />
            </div>
          )
        }))}
      </div>
      {error && cells[error.r]?.[error.c] === error.kept && <p className="demo-field__error" id={errorId} role="status">{error.text}</p>}
    </Field>
  )
}
