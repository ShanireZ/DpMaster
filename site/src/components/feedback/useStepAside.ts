import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/** 會停在畫面右下角、又需要點得到的東西：推演的播放列與立體圖的重播鍵。 */
const CONTROLS = '.instrument-rail, .stage-tools'

/** 課文占滿寬度的窄螢幕：按鈕一定壓在字上。 */
const NARROW = '(max-width: 760px)'

/** 懸浮鈕底下正好是操作鍵，或窄螢幕上正往下讀時回傳 true，讓它先讓開；往回捲就回來。 */
export function useStepAside(button: RefObject<HTMLElement | null>): boolean {
  const [aside, setAside] = useState(false)

  useEffect(() => {
    let frame = 0
    let last = window.scrollY
    let reading = false
    const look = () => {
      frame = 0
      const own = button.current?.getBoundingClientRect()
      if (!own) return
      const moved = window.scrollY - last
      // 手指抖動的幾像素不算換方向。
      if (Math.abs(moved) > 6) {
        reading = moved > 0
        last = window.scrollY
      }
      setAside((reading && window.matchMedia(NARROW).matches) || [...document.querySelectorAll(CONTROLS)].some((control) => {
        const box = control.getBoundingClientRect()
        return box.width > 0 && box.left < own.right && box.right > own.left && box.top < own.bottom && box.bottom > own.top
      }))
    }
    const later = () => { frame ||= requestAnimationFrame(look) }
    // 換頁、課文陸續載入都會改變頁面高度，不只有捲動。
    const grown = new ResizeObserver(later)
    grown.observe(document.body)
    // 立體畫面就緒時才長出重播鍵，那一刻頁面可能沒有在捲動。
    const ready = new MutationObserver(later)
    ready.observe(document.body, { attributes: true, attributeFilter: ['data-stage'], subtree: true })
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('resize', later)
    return () => {
      cancelAnimationFrame(frame)
      grown.disconnect()
      ready.disconnect()
      window.removeEventListener('scroll', later)
      window.removeEventListener('resize', later)
    }
  }, [button])

  return aside
}
