import type { RefObject } from 'react'
import { Link, NavLink, useLocation, useMatch } from 'react-router-dom'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { useTheme } from '../../theme/ThemeContext'
import { getPart } from '../../data/catalog'
import { getPageMeta } from '../../lib/pageMeta.ts'
import LanguageSwitch from './LanguageSwitch.tsx'

export default function TopBar({
  onHamburger,
  mobileOpen,
  hamburgerRef,
}: {
  onHamburger: () => void
  mobileOpen: boolean
  hamburgerRef: RefObject<HTMLButtonElement | null>
}) {
  const { theme, toggle } = useTheme()
  const location = useLocation()
  const match = useMatch('/part/:pid/*')
  const pid = match?.params.pid
  const slug = match?.params['*']
  const part = pid ? getPart(pid) : undefined
  const type = part && slug ? part.types.find((t) => t.slug === slug) : undefined
  const currentLabel = getPageMeta(location.pathname).breadcrumbs.at(-1)?.name
  const isHome = location.pathname === '/'

  return (
    <header className={`topbar${isHome ? ' topbar--home' : ''}${mobileOpen ? ' topbar--menu-open' : ''}`}>
      <button
        ref={hamburgerRef}
        type="button"
        className="icon-btn hamburger"
        onClick={onHamburger}
        aria-label={mobileOpen ? '关闭导航' : '打开导航'}
        aria-expanded={mobileOpen}
        aria-controls="site-sidebar"
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      {!isHome && (
        <nav className={`crumbs${type ? ' crumbs--deep' : ''}`} aria-label="面包屑">
          <NavLink to="/" end>首页</NavLink>
          {part && (
            <>
              <span className="sep">/</span>
              {type ? (
                <Link to={`/part/${part.id}`}>{part.title}</Link>
              ) : (
                <span className="cur" aria-current="page">{part.title}</span>
              )}
            </>
          )}
          {type && (
            <>
              <span className="sep">/</span>
              <span className="cur" aria-current="page">{type.title}</span>
            </>
          )}
          {!part && (
            <>
              <span className="sep">/</span>
              <span className="cur" aria-current="page">{currentLabel}</span>
            </>
          )}
        </nav>
      )}

      <div className="topbar__spacer" />

      <LanguageSwitch />
      <button type="button" className="icon-btn" onClick={toggle} aria-label="切换深浅色">
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
    </header>
  )
}
