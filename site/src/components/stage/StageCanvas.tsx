import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { SceneFactory } from './kit.ts'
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
  target?: RefObject<HTMLElement | null>
  scroller?: RefObject<HTMLElement | null>
  /** 每次遞增就把視角轉回預設。 */
  recenter?: number
  /** 可橫拖轉動的場景把橫向手勢留給自己，直向仍捲動頁面。 */
  turns?: boolean
}

/**
 * 等頁面載完、主執行緒空下來再啟動。建立 WebGL 可能要好幾百毫秒（瀏覽器得先起繪圖處理程序），
 * 不能和首屏、換頁搶時間；在那之前原圖與表格都已經在畫面上。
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
  target,
  scroller,
  recenter = 0,
  turns = false,
}: StageCanvasProps<P>) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<StageHandle<P> | null>(null)
  const latest = useRef({ props, onStatus, onPick })

  useEffect(() => {
    latest.current = { props, onStatus, onPick }
    handleRef.current?.update(props)
  }, [props, onStatus, onPick])

  useEffect(() => {
    if (recenter > 0) handleRef.current?.recenter()
  }, [recenter])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let alive = true

    const mount = async () => {
      try {
        await pageSettled()
        if (!alive) return
        const [runtime, scene] = await Promise.all([import('./runtime.ts'), load()])
        if (!alive) return
        const handle = runtime.mountStage<P>({
          canvas,
          create: scene.default,
          props: latest.current.props,
          target: target?.current,
          scroller: scroller?.current,
          onReady: () => latest.current.onStatus('ready'),
          onLost: () => latest.current.onStatus('failed'),
          onPick: (id) => latest.current.onPick?.(id),
        })
        handleRef.current = handle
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
  }, [load, scroller, target])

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
