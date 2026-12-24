import { useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import type { StageNode } from './heroNodes.ts'

/** 鍵盤與螢幕閱讀器的入口：同一批節點，整列只佔一個 Tab 停留點，用方向鍵走。 */
export function NodeList({ nodes, selected, onSelect, ref }: {
  nodes: readonly StageNode[]
  selected: number | null
  onSelect: (id: number, keyboard: boolean) => void
  ref: RefObject<HTMLUListElement | null>
}) {
  const [at, setAt] = useState(0)
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const next = step ? at + step : event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1 : null
    if (next === null || next < 0 || next >= nodes.length) return
    event.preventDefault()
    setAt(next)
    event.currentTarget.querySelectorAll('button')[next].focus()
  }
  return (
    <ul ref={ref} className="stage-nodes" aria-label="图中的节点" onKeyDown={onKeyDown}>
      {nodes.map((node, id) => (
        <li key={id}>
          <button
            type="button"
            tabIndex={id === at ? 0 : -1}
            aria-pressed={selected === id}
            onFocus={() => setAt(id)}
            onClick={() => onSelect(id, true)}
          >
            {node.name}{node.value === undefined ? '' : `，${node.value}`}
          </button>
        </li>
      ))}
    </ul>
  )
}
