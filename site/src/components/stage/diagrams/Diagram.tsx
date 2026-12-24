import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { trail } from '../trail.ts'
import type { StageNode } from '../heroNodes.ts'
import type { StageSpots } from '../StageCanvas.tsx'
import { useHeroStage } from '../useHeroStage.tsx'
import { DIAGRAMS } from './diagramScenes.ts'
import type { DiagramId } from './diagramScenes.ts'
import { layoutTags } from './layoutTags.ts'
import type { TagSide } from './layoutTags.ts'
import './diagram.css'

/** 選中一個零件時，只有它、它的來源與更早的來路保持全亮。 */
const roleOf = (nodes: readonly StageNode[], selected: number | null, id: number) => {
  if (selected === null) return undefined
  if (id === selected) return 'self'
  if (nodes[selected].sources.some((source) => source.id === id)) return 'source'
  return trail(nodes, selected).has(id) ? 'trail' : 'rest'
}

/**
 * 文章裡的圖：立體場景加上貼著零件的網頁文字。讀到它才播一次，播完就靜止。
 * children 是同一張圖的線稿，只在立體畫面起不來時出現。
 */
export function Diagram({ id, label, children }: { id: DiagramId; label: string; children: ReactNode }) {
  const [waiting, setWaiting] = useState(true)
  const frame = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const latest = useRef<{ spots: StageSpots | null; nodes: readonly StageNode[] }>({ spots: null, nodes: [] })
  const sides = useRef(new Map<number, TagSide>())

  const arrange = useCallback(() => {
    const { spots, nodes } = latest.current
    if (!spots || !layer.current || !frame.current) return
    const box = spots.box()
    const outer = frame.current.getBoundingClientRect()
    const shown = [...layer.current.children].flatMap((child) => {
      const element = child as HTMLElement
      const node = Number(element.dataset.node)
      const at = spots.spot(node)
      element.dataset.shown = at?.seen === false ? 'false' : 'true'
      return at && at.seen !== false ? [{ element, node, at }] : []
    })
    const places = layoutTags(shown.map(({ element, node, at }) => ({
      at: { ...at, x: at.x - outer.left, y: at.y - outer.top },
      width: element.offsetWidth,
      height: element.offsetHeight,
      side: nodes[node].tag!.side,
      last: sides.current.get(node),
    })), { width: outer.width, height: box.bottom - outer.top })
    shown.forEach(({ element, node }, i) => {
      const { x, y, side } = places[i]
      sides.current.set(node, side)
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
    })
  }, [])

  const { status, nodes, selected, spots, canvas, tools } = useHeroStage(DIAGRAMS[id], { turns: true, eager: false, waiting, onFrame: arrange })
  // 文字一進 DOM 就要有對應的節點資料，下一影格隨時會來。
  useLayoutEffect(() => {
    latest.current = { spots: spots.current, nodes }
    arrange()
  }, [arrange, nodes, spots, status])

  useEffect(() => {
    // 露出大半才開始播：太早播完，讀到時已經錯過。
    const watch = new IntersectionObserver((entries) => {
      if (!entries.at(-1)!.isIntersecting) return
      watch.disconnect()
      setWaiting(false)
    }, { threshold: 0.55 })
    watch.observe(frame.current!)
    return () => watch.disconnect()
  }, [])

  return (
    <div ref={frame} className="diagram" data-stage={status} data-diagram={id} role="group" aria-label={label}>
      {status === 'failed' ? children : (
        <>
          {canvas}
          <div ref={layer} className="diagram__tags" aria-hidden="true">
            {nodes.map(({ tag }, node) => tag && (
              <span key={node} className="diagram__tag" data-node={node} data-tone={tag.tone} data-bare={tag.side === 'on' ? '' : undefined} data-role={roleOf(nodes, selected, node)}>
                {tag.text}
              </span>
            ))}
          </div>
          {tools}
        </>
      )}
    </div>
  )
}
