import { useCallback, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import type { StageNode } from './heroNodes.ts'
import type { LoadHero } from './heroScenes.ts'
import { NodeCard } from './NodeCard.tsx'
import type { NodeCardHandle } from './NodeCard.tsx'
import { NodeList } from './NodeList.tsx'
import { NodeTags } from './NodeTags.tsx'
import type { NodeTagsHandle } from './NodeTags.tsx'
import { StageCanvas } from './StageCanvas.tsx'
import type { StageSpots } from './StageCanvas.tsx'
import type { HeroProps, StageStatus } from './stageTypes.ts'

/**
 * 一座可以追問的主視覺。canvas 與 tools 分開給：首頁的畫布在文字底下，按鈕得在上面。
 */
export function useHeroStage(load: LoadHero, { target, turns = false, eager = true, waiting = false, onFrame }: {
  target?: RefObject<HTMLElement | null>
  turns?: boolean
  eager?: boolean
  waiting?: boolean
  /** 每次畫完一影格，零件的位置都可能變了。 */
  onFrame?: () => void
} = {}) {
  const [status, setStatus] = useState<StageStatus>('pending')
  const [nodes, setNodes] = useState<StageNode[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [byKeyboard, setByKeyboard] = useState(false)
  const [explored, setExplored] = useState(false)
  const [replay, setReplay] = useState(0)
  const spots = useRef<StageSpots>(null)
  const card = useRef<NodeCardHandle>(null)
  const tags = useRef<NodeTagsHandle>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const loadScene = useCallback(async () => {
    const hero = await load()
    setNodes(hero.nodes)
    return hero
  }, [load])
  const props = useMemo<HeroProps>(() => ({ selected, replay, waiting }), [selected, replay, waiting])
  const pick = useCallback((id: number, keyboard = false) => {
    setSelected(id)
    setByKeyboard(keyboard)
    setExplored(true)
  }, [])
  const close = useCallback(() => {
    setSelected((id) => {
      // 從清單開的卡片，關掉之後焦點回到清單，不掉回頁首。
      if (id !== null && document.activeElement?.closest('.node-card')) {
        listRef.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus({ preventScroll: true })
      }
      return null
    })
  }, [])
  /** 從卡片裡追到來源：原本的按鈕會消失，焦點要留在卡片上。 */
  const trace = useCallback((id: number) => pick(id, true), [pick])
  const onPick = useCallback((id: number) => pick(id), [pick])
  const onDraw = useCallback(() => {
    tags.current?.place()
    card.current?.place()
    onFrame?.()
  }, [onFrame])

  const canvas = (
    <StageCanvas
      load={loadScene}
      props={props}
      status={status}
      onStatus={setStatus}
      onPick={onPick}
      onHover={setHovered}
      onMiss={close}
      onDraw={onDraw}
      ref={spots}
      target={target}
      turns={turns}
      eager={eager}
    />
  )
  const tools = status === 'ready' && nodes.length > 0 && (
    <>
      <NodeTags nodes={nodes} hovered={hovered} selected={selected} spots={spots} ref={tags} />
      <div className="stage-tools">
        {!explored && <span>点节点看来源</span>}
        <button
          type="button"
          aria-label="重播动画"
          onClick={() => {
            setSelected(null)
            setReplay((count) => count + 1)
          }}
        >
          <RotateCcw size={17} aria-hidden="true" />
        </button>
      </div>
      <NodeList ref={listRef} nodes={nodes} selected={selected} onSelect={pick} />
      {selected !== null && (
        <NodeCard
          nodes={nodes}
          id={selected}
          spots={spots}
          tags={tags}
          focus={byKeyboard}
          onSelect={trace}
          onClose={close}
          ref={card}
        />
      )}
    </>
  )
  return { status, nodes, selected, spots, canvas, tools }
}
