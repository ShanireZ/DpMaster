import { createContext, startTransition, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'

type Theme = 'dark' | 'light'
interface ThemeCtx {
  theme: Theme
  toggle: () => void
}

const Ctx = createContext<ThemeCtx>({ theme: 'dark', toggle: () => {} })
const KEY = 'dp-master-theme'

function savedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
    'content',
    theme === 'light' ? '#f4f1ea' : '#0b0a09',
  )
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // 伺服器端和用戶端首次繪製都固定為 dark，保證預繪製 HTML 可無差異水合；
  // 實際深淺色已由 index.html 開頭的指令碼寫在 <html> 上，水合後再跟上。
  const [theme, setTheme] = useState<Theme>('dark')

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: light)')
    // 選過就用選的，沒選過就跟著系統。
    const follow = () => {
      const next = savedTheme() ?? (system.matches ? 'light' : 'dark')
      apply(next)
      // 頁面內容可能還沒水合完：一般更新會讓 React 丟掉預繪製的內容重畫，過渡更新則等它完成。
      startTransition(() => setTheme(next))
    }
    follow()
    system.addEventListener('change', follow)
    return () => system.removeEventListener('change', follow)
  }, [])

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    apply(next)
    setTheme(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* 存不了就只在這次瀏覽有效。 */
    }
  }

  return <Ctx.Provider value={{ theme, toggle }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(Ctx)
