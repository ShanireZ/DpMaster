import { useEffect, useImperativeHandle, useRef } from 'react'
import type { Ref, RefObject } from 'react'
import type { SceneFactory, Spot } from './kit.ts'
import type { StageHandle } from './runtime.ts'
import type { StageStatus } from './stageTypes.ts'
import './stage.css'

export interface StageCanvasProps<P> {
  /** 場景模組；接近可視範圍才下載，連同 three.js 一起。 */
  load: () => Promise<{ default: SceneFactory<P> }>
  props: P
  status: StageStatus
  onStatus: (status: StageStatus) => void
  onPick?: (id: number) => void
  onHover?: (id: number | null) => void
  onMiss?: () => void
  onDraw?: () => void
  /** 查詢目標在畫布上的位置；畫面還沒就緒時回傳 null。 */
  ref?: Ref<StageSpots>
  /** 首屏主角：第一次繪製之後就開始，不等整頁載完。 */
  eager?: boolean
  target?: RefObject<HTMLElement | null>
  scroller?: RefObject<HTMLElement | null>
  /** 每次遞增就把視角轉回預設。 */
  recenter?: number
  /** 可橫拖轉動的場景把橫向手勢留給自己，直向仍捲動頁面。 */
  turns?: boolean
}

export interface StageSpots {
  /** 目標目前在視窗裡的範圍（CSS 像素）。 */
  spot(id: number): Spot | null
  box(): DOMRect
}

/** 讓標題先畫出來，再開始下載與建立立體畫面。 */
async function firstPaint(): Promise<void> {
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}

/**
 * 等頁面載完、主執行緒空下來再啟動。建立 WebGL 可能要好幾百毫秒（瀏覽器得先起繪圖處理程序），
 * 不能和首屏、換頁搶時間；在那之前表格與文字都已經在畫面上。
 */
async function pageSettled(): Promise<void> {
  if (document.readyState !== 'complete') {
    await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
  }
  await new Promise<unknown>((resolve) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(resolve, { timeout: 1200 })
    else setTimeout(resolve, 1)
  })
}

/** 立體畫面本身。永遠是裝飾性的：同一份資料一定另有文字或表格。 */
export function StageCanvas<P>({
  load,
  props,
  status,
  onStatus,
  onPick,
  onHover,
  onMiss,
  onDraw,
  ref,
  eager = false,
  target,
  scroller,
  recenter = 0,
  turns = false,
}: StageCanvasProps<P>) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<StageHandle<P> | null>(null)
  const latest = useRef({ props, onStatus, onPick, onHover, onMiss, onDraw })

  useEffect(() => {
    latest.current = { props, onStatus, onPick, onHover, onMiss, onDraw }
    handleRef.current?.update(props)
  }, [props, onStatus, onPick, onHover, onMiss, onDraw])

  useImperativeHandle(ref, () => ({
    spot(id) {
      const at = handleRef.current?.spot(id)
      if (!at) return null
      const box = canvasRef.current!.getBoundingClientRect()
      return { ...at, x: box.left + at.x, y: box.top + at.y }
    },
    box: () => canvasRef.current!.getBoundingClientRect(),
  }), [])

  useEffect(() => {
    if (recenter > 0) handleRef.current?.recenter()
  }, [recenter])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let alive = true

    const mount = async () => {
      try {
        await (eager ? firstPaint() : pageSettled())
        if (!alive) return
        const [runtime, scene] = await Promise.all([import('./runtime.ts'), load()])
        if (!alive) return
        const handle = await runtime.mountStage<P>({
          canvas,
          create: scene.default,
          props: latest.current.props,
          target: target?.current,
          scroller: scroller?.current,
          turns,
          onReady: () => latest.current.onStatus('ready'),
          onLost: () => latest.current.onStatus('failed'),
          onPick: (id) => latest.current.onPick?.(id),
          onHover: (id) => latest.current.onHover?.(id),
          onMiss: () => latest.current.onMiss?.(),
          onDraw: () => latest.current.onDraw?.(),
        })
        if (!alive) {
          handle?.dispose()
          return
        }
        handleRef.current = handle
        // 分段啟動的期間內容可能又換了。
        handle?.update(latest.current.props)
        if (!handle) latest.current.onStatus('failed')
      } catch {
        // 下載失敗或場景建不起來：平面內容本來就在，維持可用即可。
        if (alive) latest.current.onStatus('failed')
      }
    }

    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      near.disconnect()
      void mount()
    }, { rootMargin: '400px 0px' })
    near.observe(canvas)

    return () => {
      alive = false
      near.disconnect()
      handleRef.current?.dispose()
      handleRef.current = null
    }
  }, [eager, load, scroller, target, turns])

  return (
    <canvas
      ref={canvasRef}
      className="stage-canvas"
      data-stage-status={status}
      data-turns={turns ? 'true' : 'false'}
      aria-hidden="true"
    />
  )
}
