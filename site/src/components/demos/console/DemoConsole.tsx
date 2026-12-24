import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Dices, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import './console.css'

export interface ConsoleExample<V> {
  name: string
  value: V
}

export interface ConsoleMode {
  id: string
  label: string
  danger?: boolean
}

export interface DemoConsoleProps<V> {
  label: string
  value: V
  onChange: (value: V) => void
  /** 第一個就是「还原」回到的樣子。 */
  examples: readonly ConsoleExample<V>[]
  random?: () => V
  modes?: readonly ConsoleMode[]
  mode?: string
  onMode?: (id: string) => void
  /** 參數台內容。 */
  panel: ReactNode
  children: ReactNode
}

/** 比這個寬度窄，參數台就收成底部抽屜；console.css 的容器查詢用同一個值。 */
const SPLIT = 680

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** 推演操作台：模式與例子在上，舞台在左，參數台在右；窄畫面時參數台從底部升起，舞台仍在眼前。 */
export function DemoConsole<V>({
  label,
  value,
  onChange,
  examples,
  random,
  modes,
  mode,
  onMode,
  panel,
  children,
}: DemoConsoleProps<V>) {
  const rootRef = useRef<HTMLElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [sheetPart, setSheetPart] = useState<string | null>(null)
  const sheetId = useId()

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setNarrow(entry.contentRect.width < SPLIT))
    observer.observe(rootRef.current!)
    return () => observer.disconnect()
  }, [])

  const current = examples.findIndex((example) => same(example.value, value))
  const open = narrow && sheetPart !== null
  const close = () => {
    setSheetPart(null)
    openerRef.current?.focus({ preventScroll: true })
  }

  return (
    <section ref={rootRef} className="demo-console" aria-label={label}>
      <div className="demo-console__bar">
        {modes && (
          <div className="demo-console__modes" role="group" aria-label="算法版本">
            {modes.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={item.id === mode}
                data-danger={item.danger ? 'true' : undefined}
                onClick={() => onMode?.(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <div className="demo-console__tools">
          {examples.length > 1 && <select
            aria-label="例子"
            value={current < 0 ? '' : current}
            onChange={(event) => onChange(examples[Number(event.target.value)].value)}
          >
            {current < 0 && <option value="">自己改的数值</option>}
            {examples.map((example, i) => <option key={example.name} value={i}>{example.name}</option>)}
          </select>}
          {random && (
            <button type="button" onClick={() => onChange(random())}>
              <Dices size={16} aria-hidden="true" /> 随机
            </button>
          )}
          <button type="button" disabled={current === 0} onClick={() => onChange(examples[0].value)}>
            <RotateCcw size={16} aria-hidden="true" /> 还原
          </button>
          {narrow && (
            <button
              ref={openerRef}
              type="button"
              className="demo-console__open"
              aria-expanded={open}
              aria-controls={open ? sheetId : undefined}
              onClick={() => (open ? close() : setSheetPart(rootRef.current!.closest<HTMLElement>('[data-part]')?.dataset.part ?? ''))}
            >
              <SlidersHorizontal size={16} aria-hidden="true" /> 参数
            </button>
          )}
        </div>
      </div>
      <div className="demo-console__body">
        <div className="demo-console__stage">{children}</div>
        {!narrow && <div className="demo-console__panel" role="group" aria-label="参数"><div className="demo-console__fields">{panel}</div></div>}
      </div>
      {open && (
        <ParameterSheet id={sheetId} part={sheetPart} root={rootRef} onClose={close}>
          <div className="demo-console__fields">{panel}</div>
        </ParameterSheet>
      )}
    </section>
  )
}

/** 內文區塊有 content-visibility，固定定位會被它困住，所以抽屜掛在 body 上並帶著章節色。 */
function ParameterSheet({ id, part, root, onClose, children }: {
  id: string
  part: string
  root: RefObject<HTMLElement | null>
  onClose: () => void
  children: ReactNode
}) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const latest = useRef(onClose)

  useEffect(() => {
    latest.current = onClose
  }, [onClose])

  useEffect(() => {
    const home = root.current!
    home.querySelector('.demo-console__body')!.scrollIntoView({ block: 'start' })
    sheetRef.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latest.current()
    }
    // 捲離這個推演就收起來，不留在別的段落上。
    const watcher = new IntersectionObserver((entries) => {
      if (entries.every((entry) => !entry.isIntersecting)) latest.current()
    })
    watcher.observe(home)
    document.addEventListener('keydown', onKey)
    return () => {
      watcher.disconnect()
      document.removeEventListener('keydown', onKey)
    }
  }, [root])

  return createPortal(
    <div ref={sheetRef} id={id} className="parameter-sheet" data-part={part} role="dialog" aria-label="参数" tabIndex={-1}>
      <button type="button" className="parameter-sheet__close" onClick={onClose} aria-label="关闭参数">
        <X size={18} aria-hidden="true" />
      </button>
      {children}
    </div>,
    document.body,
  )
}
