import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import katex from 'katex'

// 直接用 katex 繪製，繞開 react-katex（其 3.1 與 katex 0.17 不相容，會把 \max\big 當字面文字）。
// 注意：公式內不要放中文——KaTeX 數學字體無 CJK 字形；中文標註請放在 HTML 文字裡。
function render(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, { displayMode, throwOnError: false, strict: false, output: 'htmlAndMathml' })
}

/** 短公式不從中間折行；`i−1` 拆成兩行很難讀。長的仍可在運算符號後面折。 */
const SHORT = 24

export const M = ({ children }: { children: string }) => (
  <span className={children.length <= SHORT ? 'math-short' : undefined} dangerouslySetInnerHTML={{ __html: render(children, false) }} />
)

/** 窄螢幕上最多縮到這個比例；再小就看不清上下標，改成左右滑動。 */
const SMALLEST = 0.76

export function MB({ children }: { children: string }) {
  const ref = useRef<HTMLDivElement>(null)
  // 物件要固定：每次都給新的，React 會重寫整條公式，正在觀察的元素就被換掉。
  const html = useMemo(() => ({ __html: render(children, true) }), [children])
  const [scale, setScale] = useState(1)
  const [scrolls, setScrolls] = useState(false)
  const [edges, setEdges] = useState({ start: false, end: false })

  const updateEdges = () => {
    const box = ref.current!
    const start = box.scrollLeft > 1
    const end = box.scrollLeft < box.scrollWidth - box.clientWidth - 1
    setEdges((now) => (now.start === start && now.end === end ? now : { start, end }))
  }

  useEffect(() => {
    const box = ref.current!
    const formula = box.querySelector<HTMLElement>('.katex-html')
    if (!formula) return
    let natural = 0
    const observer = new ResizeObserver(() => {
      // 捲出畫面的段落不排版，量到的是 0；保留上次的結果。
      if (formula.offsetWidth === 0) return
      // 除以目前的比例就是原本的寬度，但字寬會取整，每種比例推回來都差一點。
      // 所以只在變寬時更新：比例只會往下收，不會在兩個值之間來回跳、讓整頁抖動。
      // 差到一成以上是換了字型，重新量起。
      const drawn = Number(box.style.getPropertyValue('--fit')) || 1
      const width = formula.offsetWidth / drawn
      if (width > natural || width < natural * 0.9) natural = width
      const fit = Math.min(1, Math.floor((box.clientWidth * 100) / natural) / 100)
      setScale(Math.max(SMALLEST, fit))
      setScrolls(fit < SMALLEST)
      updateEdges()
    })
    observer.observe(box)
    observer.observe(formula)
    return () => observer.disconnect()
  }, [children])

  // 縮小之後才知道還有沒有被遮住。
  useEffect(updateEdges, [scale])

  return (
    <div
      ref={ref}
      className="mathblock"
      style={scale < 1 ? { '--fit': scale } as CSSProperties : undefined}
      data-more-start={edges.start || undefined}
      data-more-end={edges.end || undefined}
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? 'group' : undefined}
      aria-label={scrolls ? '公式，可以左右滑动' : undefined}
      onScroll={updateEdges}
      dangerouslySetInnerHTML={html}
    />
  )
}
