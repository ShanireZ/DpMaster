import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ArrowUpRight, X } from 'lucide-react'
import type { StageNode } from './heroNodes.ts'
import type { NodeTagsHandle } from './NodeTags.tsx'
import { cardFormulas } from './nodeKit.ts'
import { placeCard } from './placeCard.ts'
import type { StageSpots } from './StageCanvas.tsx'

const EDGE = 12

export interface NodeCardHandle {
  place(): void
}

/**
 * 節點旁的小卡。掛在 body 上：頁首的外框會裁切，橫向軌道又帶位移，放在裡面會被切掉。
 * 窄螢幕上改為貼齊視窗下緣，不遮住畫面；位置全由樣式表決定。
 */
export function NodeCard({ nodes, id, spots, tags, focus, onSelect, onClose, ref }: {
  nodes: readonly StageNode[]
  id: number
  spots: RefObject<StageSpots | null>
  /** 節點與來源旁的標籤，和節點一樣不能蓋住。 */
  tags: RefObject<NodeTagsHandle | null>
  /** 由鍵盤開啟時把焦點帶進來。 */
  focus: boolean
  onSelect: (id: number) => void
  onClose: () => void
  ref: RefObject<NodeCardHandle | null>
}) {
  const cardRef = useRef<HTMLElement>(null)
  const nameId = useId()
  const node = nodes[id]
  const formulas = cardFormulas(node)

  useLayoutEffect(() => {
    const card = cardRef.current!
    let offset: { x: number; y: number } | null = null
    // 選取會讓場景直接跳到終局，頭兩次繪製之後位置才算數。
    let settling = 2
    const follow = () => {
      const at = spots.current?.spot(id)
      if (!at) return
      const box = spots.current!.box()
      if (box.bottom < 40 || box.top > window.innerHeight - 40 || box.right < 80 || box.left > window.innerWidth - 80) {
        onClose()
        return
      }
      card.dataset.placed = 'true'
      if (getComputedStyle(card).position === 'fixed') {
        card.style.removeProperty('left')
        card.style.removeProperty('top')
        return
      }
      if (!offset) {
        const linked = new Set(node.sources.map((source) => source.id))
        const spot = placeCard({
          node: at,
          linked: [...[...linked].flatMap((source) => spots.current!.spot(source) ?? []), ...(tags.current?.boxes() ?? [])],
          others: nodes.flatMap((_, other) => (other === id || linked.has(other) ? [] : spots.current!.spot(other) ?? [])),
          card: { width: card.offsetWidth, height: card.offsetHeight },
          stage: box,
          view: { width: document.documentElement.clientWidth, height: window.innerHeight },
        })
        offset = { x: spot.x - at.x, y: spot.y - at.y }
      }
      const x = Math.max(EDGE, Math.min(document.documentElement.clientWidth - card.offsetWidth - EDGE, at.x + offset.x))
      card.style.left = `${Math.round(x + window.scrollX)}px`
      card.style.top = `${Math.round(at.y + offset.y + window.scrollY)}px`
    }
    const place = () => {
      if (settling > 0) {
        settling--
        offset = null
      }
      follow()
    }
    const resize = () => {
      offset = null
      follow()
    }
    card.dataset.placed = 'false'
    ref.current = { place }
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', resize)
    return () => {
      ref.current = null
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', resize)
    }
  }, [id, node, nodes, onClose, ref, spots, tags])

  useEffect(() => {
    if (focus) cardRef.current?.focus({ preventScroll: true })
  }, [focus, id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <section ref={cardRef} className="node-card" role="dialog" aria-labelledby={nameId} tabIndex={-1}>
      <header className="node-card__head">
        <p className="node-card__name" id={nameId}>{node.name}</p>
        {node.value !== undefined && <p className="node-card__value">{node.value}</p>}
        <button type="button" className="node-card__close" onClick={onClose} aria-label="关闭">
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <p className="node-card__meaning">{node.meaning}</p>
      {formulas.length > 0 && (
        <div className="node-card__formulas">
          {formulas.map((formula) => <code key={formula}>{formula}</code>)}
        </div>
      )}
      {node.sources.length > 0 && (
        <ul className="node-card__sources" aria-label="来源">
          {node.sources.map((source) => (
            <li key={source.id}>
              <button type="button" data-role={source.chosen ? 'chosen' : 'source'} onClick={() => onSelect(source.id)}>
                <i aria-hidden="true" />
                {source.note}
              </button>
            </li>
          ))}
        </ul>
      )}
      {node.link && (
        <Link className="node-card__link" to={node.link.to}>
          {node.link.label} <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      )}
    </section>,
    document.body,
  )
}
