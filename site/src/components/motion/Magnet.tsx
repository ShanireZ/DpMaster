import { useRef } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import './motion.css'

const STRENGTH = 0.2

/** 滑鼠靠近時按鈕微微跟隨。直接寫樣式，不經過 React 重新算繪。 */
export default function Magnet({ children }: { children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null)
  const move = (x: number, y: number) => {
    if (body.current) body.current.style.translate = `${x}px ${y}px`
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return
    const bounds = event.currentTarget.getBoundingClientRect()
    move(
      (event.clientX - (bounds.left + bounds.width / 2)) * STRENGTH,
      (event.clientY - (bounds.top + bounds.height / 2)) * STRENGTH,
    )
  }

  return (
    <div
      className="magnet"
      onPointerMove={onPointerMove}
      onPointerLeave={() => move(0, 0)}
      onPointerCancel={() => move(0, 0)}
    >
      <div className="magnet__body" ref={body}>{children}</div>
    </div>
  )
}
