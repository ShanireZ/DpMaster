import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three'
import { Studio } from './craft.ts'
import { clamp, readTheme } from './kit.ts'
import type { SceneFactory, Spot, StageContext, StageScene } from './kit.ts'

/**
 * 整頁唯一的 WebGL 渲染器。每個場景輪流畫進同一張隱藏畫布，再複製到自己的 2D canvas：
 * 一頁十個舞台也只佔一個 WebGL context（手機瀏覽器會丟棄過多的 context）。
 * 只有「看得見而且還在動」的場景才會要求下一影格。
 */

export interface StageOptions<P> {
  canvas: HTMLCanvasElement
  create: SceneFactory<P>
  props: P
  /** 接收指標事件的元素；預設是 canvas 自己。 */
  target?: HTMLElement | null
  /** 橫向捲動容器：場景跟著捲動平移，滑鼠橫拖也交給它。 */
  scroller?: HTMLElement | null
  /** 橫拖轉動場景；沒開的話橫拖留給外層（首頁的橫向軌道）。 */
  turns?: boolean
  onReady(): void
  onLost(): void
  onPick?(id: number): void
  /** 滑鼠指到的零件換了；離開時為 null。 */
  onHover?(id: number | null): void
  /** 點在空白處。 */
  onMiss?(): void
  /** 每次重畫之後：貼著零件的網頁文字在這裡跟上。 */
  onDraw?(): void
}

export interface StageHandle<P> {
  update(props: P): void
  recenter(): void
  /** 目標在畫布上的範圍（CSS 像素）。 */
  spot(id: number): Spot | null
  dispose(): void
}

interface View {
  options: StageOptions<never>
  scene: StageScene<never>
  context: CanvasRenderingContext2D
  width: number
  height: number
  /** 螢幕的像素比，放大網頁時跟著變；停下來時一律用它，文字才清楚。 */
  ratio: number
  /** 動的時候解析度打幾折：1 不打折。 */
  pace: number
  visible: boolean
  dirty: boolean
  /** 顯示卡程式編好了，畫第一張不會卡住主執行緒。 */
  built: boolean
  ready: boolean
  calm: boolean
  slow: number
}

const DRAG_THRESHOLD = 6
/** 沒有顯示卡的電腦：動的時候最低降到這個像素比。 */
const MIN_RATIO = 0.5
/** 閒置緩動很慢，每秒 30 格就夠；高更新率的螢幕不必整頁一直滿速重畫。 */
const IDLE_GAP = 1000 / 30
/** 這麼久沒有任何操作就停下閒置緩動，省電；最後兩秒慢慢減速，看不出突然定住。 */
const REST_AFTER = 20_000
const REST_EASE = 2_000
/** 讓出主執行緒：啟動分成幾段做，中間仍能回應捲動和點按。 */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
const reducedQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)')

class Runtime {
  readonly views = new Set<View>()
  private frame = 0
  private last = 0
  /** 上一輪只剩閒置緩動。 */
  private resting = false
  /** 最後一次操作的時間。 */
  private stirred = performance.now()
  private lost = false
  private readonly renderer: WebGLRenderer
  private readonly studio: Studio

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer
    this.studio = new Studio(renderer)
    renderer.toneMapping = NeutralToneMapping
    renderer.setPixelRatio(1)
    renderer.setClearAlpha(0)
    renderer.autoClear = true
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    renderer.setScissorTest(true)
    // 逐一檢查編譯結果會讓主執行緒等顯示卡；開發時才檢查。
    renderer.debug.checkShaderErrors = import.meta.env.DEV

    renderer.domElement.addEventListener('webglcontextlost', () => {
      this.lost = true
      for (const view of this.views) {
        view.ready = false
        view.options.onLost()
      }
    })
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.lost = false
      this.studio.forget()
      this.repaint()
    })
    new MutationObserver(() => this.repaint()).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-part'],
    })
    reducedQuery().addEventListener('change', () => this.repaint())
    document.addEventListener('visibilitychange', () => this.stir())
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'scroll']) {
      window.addEventListener(type, () => this.stir(), { passive: true, capture: true })
    }
  }

  private stir(): void {
    this.stirred = performance.now()
    this.request()
  }

  private repaint(): void {
    for (const view of this.views) {
      this.paint(view)
      view.dirty = true
    }
    this.request()
  }

  /** 先把反光貼圖做好，之後換色就不必等。 */
  warm(canvas: HTMLCanvasElement): void {
    this.studio.room(readTheme(canvas).dark)
  }

  /** 換色，並換上同一主題的反光。 */
  paint(view: View): void {
    const theme = readTheme(view.options.canvas)
    view.scene.scene.environment = this.studio.room(theme.dark)
    view.scene.paint(theme)
  }

  request(): void {
    if (this.frame || this.lost || document.hidden) return
    this.frame = requestAnimationFrame((now) => this.run(now))
  }

  private run(now: number): void {
    this.frame = 0
    if (this.lost) return
    // 容許 2 毫秒誤差，60 Hz 的螢幕才會剛好隔一格畫一次。
    if (this.resting && now - this.last < IDLE_GAP - 2 && ![...this.views].some((view) => view.visible && view.dirty)) {
      this.request()
      return
    }
    const gap = this.last ? (now - this.last) / 1000 : 0
    // 停過一陣子再啟動時，不把停頓算進動畫時間。
    const delta = gap > 0 && gap < 0.25 ? Math.min(gap, 0.05) : 1 / 60
    const left = clamp((this.stirred + REST_AFTER - now) / REST_EASE)
    let again = false
    let resting = true
    for (const view of this.views) {
      if (!view.visible || !view.built || view.width === 0) continue
      const motion = view.scene.tick(this.resting ? delta * left : delta)
      const moving = motion === 'idle' && left === 0 ? false : motion
      if (view.pace < 1) this.measure(view, moving ? view.pace : 1)
      if (moving || view.dirty) this.draw(view)
      if (moving) {
        again = true
        if (moving !== 'idle') resting = false
        // 閒置時本來就隔格畫，間隔打對折才是裝置真正的速度。
        if (gap < 0.25) this.watchPace(view, this.resting ? gap / 2 : gap)
      }
    }
    this.last = again ? now : 0
    this.resting = again && resting
    if (again) this.request()
  }

  /** 持續低於約 24 fps：先降低移動中的解析度，再不行就停掉閒置緩動。停下來時恢復全解析度，教學步驟不受影響。 */
  private watchPace(view: View, gap: number): void {
    view.slow = gap > 0.042 ? view.slow + Math.min(4, gap / 0.042) : Math.max(0, view.slow - 1)
    if (view.slow < 24) return
    view.slow = 0
    if (view.ratio * view.pace > MIN_RATIO) view.pace = Math.max(MIN_RATIO / view.ratio, view.pace * 0.7)
    else view.calm = true
  }

  /** 顯示卡程式在背景編譯，好了才畫第一張。做不到背景編譯的環境（沒有顯示卡）等也沒用，直接畫。 */
  async build(view: View): Promise<void> {
    if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      await this.renderer.compileAsync(view.scene.scene, view.scene.camera)
    }
    view.built = true
    this.request()
  }

  measure(view: View, share = 1): void {
    const { canvas } = view.options
    const ratio = view.ratio * share
    const width = Math.round(canvas.clientWidth * ratio)
    const height = Math.round(canvas.clientHeight * ratio)
    if (width === 0 || height === 0) {
      view.width = 0
      return
    }
    // 大小沒變就什麼都不做；靜止的場景才不會一直要求下一影格。
    if (view.width === width && view.height === height) return
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    view.width = width
    view.height = height
    view.scene.resize(canvas.clientWidth, canvas.clientHeight)
    view.dirty = true
    this.request()
  }

  draw(view: View): void {
    const { renderer } = this
    const surface = renderer.domElement
    const { width, height, context } = view
    if (surface.width < width || surface.height < height) {
      renderer.setSize(Math.max(surface.width, width), Math.max(surface.height, height), false)
    }
    renderer.setViewport(0, 0, width, height)
    renderer.setScissor(0, 0, width, height)
    renderer.render(view.scene.scene, view.scene.camera)
    context.clearRect(0, 0, width, height)
    context.drawImage(surface, 0, surface.height - height, width, height, 0, 0, width, height)
    view.dirty = false
    if (!view.ready) {
      view.ready = true
      view.options.onReady()
    }
    view.options.onDraw?.()
  }
}

let runtime: Runtime | null = null

function sharedRuntime(): Runtime | null {
  if (runtime) return runtime
  const canvas = document.createElement('canvas')
  const attributes: WebGLContextAttributes = { alpha: true, antialias: true, powerPreference: 'low-power' }
  // 先自己要 context：拿不到就安靜退回平面內容，不讓 three 往主控台丟錯誤。
  const context = canvas.getContext('webgl2', attributes)
  if (!context) return null
  runtime = new Runtime(new WebGLRenderer({ canvas, context, ...attributes }))
  return runtime
}

const pixelRatio = () => Math.min(window.innerWidth < 768 ? 1.5 : 2, window.devicePixelRatio || 1)

export async function mountStage<P>(options: StageOptions<P>): Promise<StageHandle<P> | null> {
  const shared = sharedRuntime()
  const context = options.canvas.getContext('2d')
  if (!shared || !context) return null
  await breathe()
  shared.warm(options.canvas)
  await breathe()

  const reduced = reducedQuery()
  let mounted: View | null = null
  const stage: StageContext = {
    reduced: () => reduced.matches,
    idle: () => !reduced.matches && !mounted?.calm,
    invalidate: () => {
      if (mounted) mounted.dirty = true
      shared.request()
    },
  }
  const scene = options.create(stage)
  await breathe()
  const view: View = {
    options: options as StageOptions<never>,
    scene: scene as StageScene<never>,
    context,
    width: 0,
    height: 0,
    ratio: pixelRatio(),
    pace: 1,
    visible: false,
    dirty: true,
    built: false,
    ready: false,
    calm: false,
    slow: 0,
  }
  mounted = view
  shared.paint(view)
  scene.update(options.props)
  shared.views.add(view)
  void shared.build(view)

  const resize = new ResizeObserver(() => {
    view.ratio = pixelRatio()
    shared.measure(view)
  })
  resize.observe(options.canvas)
  const watch = new IntersectionObserver((entries) => {
    // 主執行緒忙的時候，進出好幾次會併成一批送來；只有最後一筆是現況。
    view.visible = entries.at(-1)!.isIntersecting
    if (view.visible) stage.invalidate()
  }, { rootMargin: '80px' })
  watch.observe(options.canvas)

  const release = wirePointer(options, scene, stage)
  const { scroller } = options
  const onScroll = () => {
    scene.scroll?.(scroller!.scrollLeft)
    view.dirty = true
    // 捲動當下立刻重畫，表格才會貼著捲軸走。
    if (view.visible && view.width > 0 && view.ready) shared.draw(view)
  }
  if (scroller) {
    scene.scroll?.(scroller.scrollLeft)
    scroller.addEventListener('scroll', onScroll, { passive: true })
  }

  return {
    update(props) {
      scene.update(props)
      stage.invalidate()
    },
    recenter() {
      scene.recenter?.()
      stage.invalidate()
    },
    spot(id) {
      const at = scene.spot?.(id)
      const { clientWidth, clientHeight } = options.canvas
      if (!at) return null
      return {
        x: ((at.x + 1) / 2) * clientWidth,
        y: ((1 - at.y) / 2) * clientHeight,
        w: (at.w / 2) * clientWidth,
        h: (at.h / 2) * clientHeight,
        seen: at.seen,
      }
    },
    dispose() {
      shared.views.delete(view)
      resize.disconnect()
      watch.disconnect()
      release()
      scroller?.removeEventListener('scroll', onScroll)
      scene.dispose()
    },
  }
}

/** 指標：懸停查看來龍、點一下選取、點空白處取消、橫拖轉動或平移。直向手勢與滾輪一律留給頁面。 */
function wirePointer<P>(options: StageOptions<P>, scene: StageScene<P>, stage: StageContext): () => void {
  const target = options.target ?? options.canvas
  const { canvas, scroller } = options
  let hovered: number | null = null
  let drag: { id: number; x: number; y: number; moved: boolean } | null = null
  let swallowClick = false

  const isControl = (event: Event) => event.target instanceof Element && event.target.closest('a, button, input') !== null
  const locate = (event: PointerEvent | MouseEvent) => {
    const box = canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - box.left) / box.width) * 2 - 1,
      y: 1 - ((event.clientY - box.top) / box.height) * 2,
    }
  }
  const setHover = (id: number | null) => {
    if (id === hovered) return
    hovered = id
    scene.hover?.(id)
    options.onHover?.(id)
    target.style.cursor = id === null ? '' : 'pointer'
    stage.invalidate()
  }
  const onMove = (event: PointerEvent) => {
    // 外層接管了指標時收不到放開的事件，改看按鍵狀態。
    if (drag && event.buttons === 0) drag = null
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x
      const dy = event.clientY - drag.y
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return
        drag.moved = true
        if (options.turns || scroller) target.setPointerCapture(event.pointerId)
        setHover(null)
      }
      if (options.turns) scene.turn?.(dx)
      else if (scroller && event.pointerType === 'mouse') scroller.scrollLeft -= dx
      drag.x = event.clientX
      stage.invalidate()
      return
    }
    if (event.pointerType === 'touch') return
    const point = locate(event)
    if (scene.lean) {
      scene.lean(point)
      stage.invalidate()
    }
    setHover(isControl(event) ? null : scene.pick?.(point.x, point.y) ?? null)
  }
  const onDown = (event: PointerEvent) => {
    swallowClick = false
    if (event.button !== 0 || isControl(event)) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
  }
  const onEnd = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return
    swallowClick = drag.moved
    drag = null
  }
  const onLeave = () => {
    setHover(null)
    if (scene.lean) {
      scene.lean(null)
      stage.invalidate()
    }
  }
  const onClick = (event: MouseEvent) => {
    if (swallowClick || isControl(event)) return
    const point = locate(event)
    const id = scene.pick?.(point.x, point.y) ?? null
    if (id !== null) {
      scene.choose?.(id)
      options.onPick?.(id)
    } else options.onMiss?.()
    stage.invalidate()
  }

  target.addEventListener('pointermove', onMove)
  target.addEventListener('pointerdown', onDown)
  target.addEventListener('pointerup', onEnd)
  target.addEventListener('pointercancel', onEnd)
  target.addEventListener('pointerleave', onLeave)
  target.addEventListener('click', onClick)
  return () => {
    target.style.cursor = ''
    target.removeEventListener('pointermove', onMove)
    target.removeEventListener('pointerdown', onDown)
    target.removeEventListener('pointerup', onEnd)
    target.removeEventListener('pointercancel', onEnd)
    target.removeEventListener('pointerleave', onLeave)
    target.removeEventListener('click', onClick)
  }
}
