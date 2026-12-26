import type { ReactNode } from 'react'
import './motion.css'

/**
 * 進場時輕輕上移。只動位置、不動透明度：預先產生的頁面在程式載入前就要讀得到。
 */
export default function AnimatedContent({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className ? `rise-in ${className}` : 'rise-in'}>{children}</div>
}
