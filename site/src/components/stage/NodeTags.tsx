import { useImperativeHandle, useLayoutEffect, useRef } from 'react'
import type { Ref, RefObject } from 'react'
import { layoutTags } from './diagrams/layoutTags.ts'
import type { TagSide } from './diagrams/layoutTags.ts'
import type { Spot } from './kit.ts'
import { nodeLabel } from './nodeKit.ts'
import type { StageNode } from './nodeKit.ts'
import type { StageSpots } from './StageCanvas.tsx'

/** 來源太多時只標前幾個，其餘在卡片裡。 */
const MOST = 6

export interface NodeTagsHandle {
  place(): void
  /** 標籤目前佔住的範圍（視窗座標），卡片會避開。 */
  boxes(): readonly Spot[]
}

/** 滑鼠指到的、選中的與它的來源，各自貼上名稱和數值。插圖裡本來就有字的零件不重複標。 */
export function NodeTags({ nodes, hovered, selected, spots, ref }: {
  nodes: readonly StageNode[]
  hovered: number | null
  selected: number | null
  spots: RefObject<StageSpots | null>
  ref: Ref<NodeTagsHandle>
}) {
  const layer = useRef<HTMLDivElement>(null)
  const sides = useRef(new Map<number, TagSide>())
  const boxes = useRef<Spot[]>([])
  const latest = useRef(() => {})
  const roles = new Map<number, 'self' | 'chosen' | 'source' | 'hover'>()
  if (selected !== null) {
    roles.set(selected, 'self')
    const sources = nodes[selected].sources.toSorted((a, b) => Number(b.chosen) - Number(a.chosen))
    for (const { id, chosen } of sources) if (roles.size <= MOST && !roles.has(id)) roles.set(id, chosen ? 'chosen' : 'source')
  }
  if (hovered !== null && hovered < nodes.length && !roles.has(hovered)) roles.set(hovered, 'hover')
  const shown = [...roles].filter(([id]) => !nodes[id].tag)

  useLayoutEffect(() => {
    const place = () => {
      const outer = layer.current!.getBoundingClientRect()
      const seen = [...layer.current!.children].flatMap((child) => {
        const element = child as HTMLElement
        const id = Number(element.dataset.node)
        const at = spots.current?.spot(id)
        element.dataset.shown = at && at.seen !== false ? 'true' : 'false'
        return at && at.seen !== false ? [{ element, id, at }] : []
      })
      const places = layoutTags(seen.map(({ element, id, at }) => ({
        at: { ...at, x: at.x - outer.left, y: at.y - outer.top },
        width: element.offsetWidth,
        height: element.offsetHeight,
        side: 'up',
        last: sides.current.get(id),
      })), outer)
      boxes.current = seen.map(({ element, id }, i) => {
        const { x, y, side } = places[i]
        sides.current.set(id, side)
        element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
        return { x: x + outer.left, y: y + outer.top, w: element.offsetWidth / 2, h: element.offsetHeight / 2 }
      })
    }
    latest.current = place
    place()
  })
  useImperativeHandle(ref, () => ({ place: () => latest.current(), boxes: () => boxes.current }), [])

  return (
    <div ref={layer} className="node-tags" aria-hidden="true">
      {shown.map(([id, role]) => (
        <span key={id} className="node-tag" data-node={id} data-role={role}>{nodeLabel(nodes[id])}</span>
      ))}
    </div>
  )
}
