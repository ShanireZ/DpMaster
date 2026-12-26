import { useEffect, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, RefObject } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MoveHorizontal } from 'lucide-react'
import PartGlyph from '../components/PartGlyph.tsx'
import { loadFamilyScene } from '../components/stage/heroScenes.ts'
import { useHeroStage } from '../components/stage/useHeroStage.tsx'
import { PARTS } from '../data/catalog.ts'
import type { Part, PartId } from '../data/catalog.ts'
import type { AtlasMotion } from './HomeMotionController.tsx'

/** 一個家族：立體模型回答「這是什麼狀態」，旁邊的清單直接通往每一課。 */
function FamilyScene({ part }: { part: Part }) {
  const { status, canvas, tools } = useHeroStage(loadFamilyScene[part.id], { eager: false })
  const home = `/part/${part.id}`
  return (
    <li className="family-scene" id={`family-${part.id}`} data-part={part.id}>
      <div className="family-scene__model" data-stage={status}>
        {status === 'failed' && <PartGlyph id={part.id} size={300} />}
        {canvas}
        {tools}
      </div>
      <div className="family-scene__copy">
        <h3>
          <Link to={home} draggable={false}>{part.title}</Link>
        </h3>
        <p className="family-scene__tagline">{part.tagline}</p>
        <ul className="family-scene__lessons" aria-label={`${part.title}的课程`}>
          {part.types.map((type) => (
            <li key={type.slug}>
              {type.status === 'ready'
                ? <Link to={`${home}/${type.slug}`} draggable={false}>{type.title}</Link>
                : <span>{type.title}</span>}
            </li>
          ))}
        </ul>
        <Link to={home} className="family-scene__action" draggable={false} aria-label={`从此开始：${part.title}`}>
          从此开始 <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </li>
  )
}

/** 哪一個家族在視窗正中央；橫向與直向排列都適用。 */
function useCentred(listRef: RefObject<HTMLOListElement | null>): PartId | null {
  const [current, setCurrent] = useState<PartId | null>(null)
  useEffect(() => {
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.part as PartId
        setCurrent((now) => (entry.isIntersecting ? id : now === id ? null : now))
      }
    }, { rootMargin: '-50% -50% -50% -50%' })
    for (const item of listRef.current!.children) watch.observe(item)
    return () => watch.disconnect()
  }, [listRef])
  return current
}

/** 七種狀態空間：桌面往旁邊走，窄螢幕往下走。 */
export function StateAtlas({ motion }: { motion: RefObject<AtlasMotion | null> }) {
  const listRef = useRef<HTMLOListElement>(null)
  const current = useCentred(listRef)
  const lessonTotal = PARTS.reduce((total, part) => total + part.types.length, 0)

  const jump = (event: MouseEvent<HTMLAnchorElement>, id: PartId) => {
    const scene = document.querySelector<HTMLElement>(`#family-${id}`)
    if (!scene || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    if (motion.current) motion.current.show(scene, 'smooth')
    else {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      scene.scrollIntoView({ behavior: calm ? 'instant' : 'smooth', block: 'start', inline: 'center' })
    }
  }
  /** 鍵盤走到軌道外的連結時，軌道跟著過去；瀏覽器自己捲會把釘住的版面推歪。 */
  const follow = (event: FocusEvent<HTMLOListElement>) => {
    if (!motion.current || !event.target.matches(':focus-visible')) return
    const scene = event.target.closest<HTMLElement>('.family-scene')
    if (scene) motion.current.show(scene, 'instant')
  }

  return (
    <div className="state-atlas-runway">
      <section
        className="state-atlas"
        aria-labelledby="state-atlas-title"
        aria-describedby="state-atlas-instructions"
      >
        <div className="state-atlas__track">
          <div className="state-atlas__intro">
            <h2 id="state-atlas-title">
              七种
              <span>状态空间</span>
            </h2>
            <p>
              {lessonTotal} 门课程沿七个 DP 家族展开，从状态含义进入，沿转移路径抵达答案。
            </p>
            <span className="state-atlas__gesture" id="state-atlas-instructions">
              <MoveHorizontal size={16} aria-hidden="true" />
              滚动或左右拖动浏览
            </span>
          </div>

          <ol ref={listRef} className="family-scenes" onFocus={follow}>
            {PARTS.map((part) => <FamilyScene key={part.id} part={part} />)}
          </ol>
        </div>

        <nav className="family-index" aria-label="七个家族">
          <ol>
            {PARTS.map((part) => (
              <li key={part.id} data-part={part.id}>
                <a
                  href={`#family-${part.id}`}
                  draggable={false}
                  aria-label={`${part.code}：${part.title}`}
                  aria-current={current === part.id ? 'true' : undefined}
                  onClick={(event) => jump(event, part.id)}
                >
                  <b>{part.code}</b>
                  <span>{part.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </section>
    </div>
  )
}
