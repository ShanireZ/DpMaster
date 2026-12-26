import { useEffect } from 'react'
import type { RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** 橫向軌道接管捲動時，跳到某個家族得經過它。 */
export interface AtlasMotion {
  show(scene: HTMLElement, behavior: ScrollBehavior): void
}

type HomeMotionControllerProps = {
  rootRef: RefObject<HTMLDivElement | null>
  /** 只有橫向模式才有值。 */
  atlasRef: RefObject<AtlasMotion | null>
}

export default function HomeMotionController({ rootRef, atlasRef }: HomeMotionControllerProps) {
  useEffect(() => {
    let disposed = false
    let cleanup = () => {}

    function mountMotion() {
      if (disposed || !rootRef.current) return

      gsap.registerPlugin(ScrollTrigger)
      const root = rootRef.current
      const media = gsap.matchMedia()
      const context = gsap.context(() => {
        const topbar = document.querySelector('.topbar--home')
        const showAtlasTopbar = () => topbar?.classList.add('topbar--atlas')
        const showHeroTopbar = () => topbar?.classList.remove('topbar--atlas')

        media.add(
          {
            motionAllowed: '(prefers-reduced-motion: no-preference)',
            desktop: '(min-width: 1025px)',
          },
          (match) => {
            const { motionAllowed, desktop } = match.conditions as {
              motionAllowed: boolean
              desktop: boolean
            }

            if (!motionAllowed) {
              ScrollTrigger.create({
                trigger: '.state-atlas',
                start: 'top top',
                end: 'bottom top',
                onEnter: showAtlasTopbar,
                onEnterBack: showAtlasTopbar,
                onLeaveBack: showHeroTopbar,
              })
              return
            }
            root.classList.add('home--gsap')

            gsap.fromTo(
              '.home-hero__image, .home-hero__stage',
              { scale: 1, yPercent: 0 },
              {
                scale: 1.14,
                yPercent: 4,
                ease: 'none',
                scrollTrigger: {
                  trigger: '.home-hero',
                  start: 'top top',
                  end: 'bottom top',
                  scrub: 1,
                },
              },
            )

            gsap.to('.home-hero__content', {
              yPercent: -12,
              autoAlpha: 0.18,
              ease: 'none',
              scrollTrigger: {
                trigger: '.home-hero',
                start: '45% top',
                end: 'bottom top',
                scrub: 1,
              },
            })

            if (desktop) {
              const atlas = root.querySelector<HTMLElement>('.state-atlas')
              const track = root.querySelector<HTMLElement>('.state-atlas__track')
              const runway = root.querySelector<HTMLElement>('.state-atlas-runway')
              if (!atlas || !track || !runway) return

              const distance = () => Math.max(0, track.scrollWidth - atlas.clientWidth)
              // 跑道比一屏多出整段橫移距離；ScrollTrigger 每次重算起訖點之前要先更新。
              const layRunway = () => runway.style.setProperty('--atlas-distance', `${distance()}px`)
              layRunway()
              ScrollTrigger.addEventListener('refreshInit', layRunway)
              const horizontalTween = gsap.to(track, {
                x: () => -distance(),
                ease: 'none',
                scrollTrigger: {
                  // ★ 釘住由 CSS sticky 負責（home.css），這裡不能用 pin。
                  // 滾輪捲動在瀏覽器的合成執行緒，JS 晚一影格才把版面拉回來，整區會上下跳；
                  // pin 改用 fixed 又會被帶 transform 的祖先破壞包含塊，曾貢獻 CLS 0.46。
                  trigger: runway,
                  start: 'top top',
                  end: () => `+=${distance()}`,
                  scrub: true,
                  invalidateOnRefresh: true,
                  onEnter: showAtlasTopbar,
                  onEnterBack: showAtlasTopbar,
                  onLeaveBack: showHeroTopbar,
                },
              })

              let activePointerId: number | null = null
              let dragStartX = 0
              let dragStartScroll = 0
              let dragTargetScroll = 0
              let dragTargetProgress = 0
              let dragMoved = false
              let blockClickUntil = 0

              const scrollBounds = () => {
                const trigger = horizontalTween.scrollTrigger
                return {
                  start: Number(trigger?.start ?? 0),
                  end: Number(trigger?.end ?? distance()),
                }
              }
              atlasRef.current = {
                show(scene, behavior) {
                  atlas.scrollLeft = 0
                  const { start, end } = scrollBounds()
                  const left = scene.getBoundingClientRect().left - track.getBoundingClientRect().left
                  const centred = left - (atlas.clientWidth - scene.offsetWidth) / 2
                  window.scrollTo({ top: gsap.utils.clamp(start, end, start + centred), left: window.scrollX, behavior })
                },
              }
              const endDrag = (event?: PointerEvent) => {
                if (activePointerId === null) return
                if (event && event.pointerId !== activePointerId) return
                const pointerId = activePointerId
                activePointerId = null
                if (dragMoved) {
                  window.scrollTo({
                    top: dragTargetScroll,
                    left: window.scrollX,
                    behavior: 'instant',
                  })
                  ScrollTrigger.update()
                  horizontalTween.progress(dragTargetProgress)
                }
                if (atlas.hasPointerCapture(pointerId)) {
                  atlas.releasePointerCapture(pointerId)
                }
                if (dragMoved) blockClickUntil = performance.now() + 400
                atlas.classList.remove('state-atlas--dragging')
              }
              const onPointerDown = (event: PointerEvent) => {
                if (event.pointerType === 'mouse' && event.button !== 0) return
                if (activePointerId !== null) return
                activePointerId = event.pointerId
                dragStartX = event.clientX
                window.scrollTo({
                  top: window.scrollY,
                  left: window.scrollX,
                  behavior: 'instant',
                })
                ScrollTrigger.update()
                dragStartScroll = window.scrollY
                dragTargetScroll = dragStartScroll
                const { start, end } = scrollBounds()
                dragTargetProgress = end > start
                  ? gsap.utils.clamp(0, 1, (dragStartScroll - start) / (end - start))
                  : 0
                dragMoved = false
              }
              const onPointerMove = (event: PointerEvent) => {
                if (event.pointerId !== activePointerId) return
                const delta = event.clientX - dragStartX
                if (!dragMoved) {
                  if (Math.abs(delta) < 6) return
                  dragMoved = true
                  // 真的拖起來才接管指標：一按下就接管的話，點擊會改送給整條軌道，裡面的連結收不到。
                  atlas.setPointerCapture(event.pointerId)
                  atlas.classList.add('state-atlas--dragging')
                }
                event.preventDefault()

                const { start, end } = scrollBounds()
                const nextScroll = Math.round(
                  gsap.utils.clamp(start, end, dragStartScroll - delta),
                )
                dragTargetScroll = nextScroll
                dragTargetProgress = end > start ? (nextScroll - start) / (end - start) : 0
                horizontalTween.progress(dragTargetProgress)
              }
              const onNativeDragStart = (event: DragEvent) => {
                event.preventDefault()
              }
              const onClickCapture = (event: MouseEvent) => {
                if (performance.now() > blockClickUntil) return
                event.preventDefault()
                event.stopPropagation()
                blockClickUntil = 0
              }

              atlas.classList.add('state-atlas--draggable')
              atlas.addEventListener('pointerdown', onPointerDown)
              atlas.addEventListener('pointermove', onPointerMove)
              // 還沒接管指標之前，可能在軌道外放開，所以在整個視窗上收尾。
              window.addEventListener('pointerup', endDrag)
              window.addEventListener('pointercancel', endDrag)
              atlas.addEventListener('lostpointercapture', endDrag)
              atlas.addEventListener('dragstart', onNativeDragStart)
              atlas.addEventListener('click', onClickCapture, true)

              return () => {
                endDrag()
                atlasRef.current = null
                ScrollTrigger.removeEventListener('refreshInit', layRunway)
                runway.style.removeProperty('--atlas-distance')
                atlas.classList.remove('state-atlas--draggable', 'state-atlas--dragging')
                atlas.removeEventListener('pointerdown', onPointerDown)
                atlas.removeEventListener('pointermove', onPointerMove)
                window.removeEventListener('pointerup', endDrag)
                window.removeEventListener('pointercancel', endDrag)
                atlas.removeEventListener('lostpointercapture', endDrag)
                atlas.removeEventListener('dragstart', onNativeDragStart)
                atlas.removeEventListener('click', onClickCapture, true)
              }
            } else {
              ScrollTrigger.create({
                trigger: '.state-atlas',
                start: 'top top',
                end: 'bottom top',
                onEnter: showAtlasTopbar,
                onEnterBack: showAtlasTopbar,
                onLeaveBack: showHeroTopbar,
              })
            }
          },
        )
      }, root)

      cleanup = () => {
        root.classList.remove('home--gsap')
        document.querySelector('.topbar--home')?.classList.remove('topbar--atlas')
        media.revert()
        context.revert()
      }
    }

    mountMotion()

    return () => {
      disposed = true
      cleanup()
    }
  }, [atlasRef, rootRef])

  return null
}
