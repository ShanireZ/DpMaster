/** 背景動畫很慢，每秒 30 格就夠；一陣子沒有操作就停下，省電。 */
const FRAME_GAP = 1000 / 30
const REST_AFTER = 20_000

/** 反覆呼叫 draw（引數是動畫自己的毫秒數）；停下的時間不算在內。減少動態時只畫 still 這一刻。 */
export function ambientLoop(canvas: HTMLCanvasElement, draw: (clock: number) => void, still: number): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame = 0
  let clock = reduced ? still : 0
  let last = 0
  let stirred = performance.now()

  const run = (now: number) => {
    frame = 0
    if (last && now - last < FRAME_GAP - 2) {
      request()
      return
    }
    if (!reduced && last) clock += Math.min(now - last, 100)
    last = now
    draw(clock)
    if (!reduced && now - stirred < REST_AFTER) request()
    else last = 0
  }
  const request = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(run)
  }
  const stir = () => {
    stirred = performance.now()
    request()
  }
  const onVisible = () => {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
    stir()
  }
  const resize = new ResizeObserver(stir)
  resize.observe(canvas)
  if (!reduced) for (const type of ['pointermove', 'keydown', 'scroll']) window.addEventListener(type, stir, { passive: true })
  document.addEventListener('visibilitychange', onVisible)
  request()

  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    for (const type of ['pointermove', 'keydown', 'scroll']) window.removeEventListener(type, stir)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
