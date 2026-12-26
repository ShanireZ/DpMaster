import { useEffect, useId, useRef, useState } from 'react'
import { Check, Languages, X } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { LOCALE } from '../../i18n/locale.ts'
import { getLocale, LOCALES, localizedPath, preferredLocale } from '../../i18n/locales.ts'
import type { LocaleDefinition } from '../../i18n/locales.ts'
import { isPublicPath } from '../../lib/publicRoutes.ts'
import './languageSwitch.css'

const STORAGE_KEY = 'dp-master-locale'

function rememberLocale(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* 儲存不可用時只是不記住選擇 */
  }
}

/** 讀者選過的語言優先，其次是瀏覽器偏好；和這一頁相同就不必提。 */
function suggestedLocale(): LocaleDefinition | undefined {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    /* 沿用瀏覽器偏好 */
  }
  const locale = LOCALES.some(({ id }) => id === saved)
    ? getLocale(saved!)
    : preferredLocale(navigator.languages)
  return locale && locale.id !== LOCALE.id ? locale : undefined
}

/** 小節錨點由標題文字產生，各語言不同；換語言時改帶第幾節。 */
function sectionHash(): string {
  const line = window.innerHeight * 0.3
  const passed = [...document.querySelectorAll('h2.section-title')]
    .filter((heading) => heading.getBoundingClientRect().top <= line).length
  return passed > 0 ? `#section-${passed}` : ''
}

export default function LanguageSwitch() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [suggestion, setSuggestion] = useState<LocaleDefinition>()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const path = isPublicPath(location.pathname) ? location.pathname : '/'

  useEffect(() => {
    queueMicrotask(() => setSuggestion(suggestedLocale()))
  }, [])

  // 開始往下讀就是決定留下來了；提示不該一直蓋著課文。
  useEffect(() => {
    if (!suggestion) return
    const onScroll = () => {
      if (window.scrollY > 160) setSuggestion(undefined)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [suggestion])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const linkFor = (locale: LocaleDefinition) => ({
    href: `${localizedPath(path, locale.prefix)}${path === location.pathname ? location.search : ''}`,
    hrefLang: locale.lang,
    lang: locale.lang,
    // 每種語言是獨立的產物，用整頁導覽；小節位置在點下的當下才知道。
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      rememberLocale(locale.id)
      event.currentTarget.hash = sectionHash()
    },
  })

  return (
    <div
      className="language"
      ref={rootRef}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <button
        type="button"
        ref={buttonRef}
        className="icon-btn language__button"
        aria-label={`语言：${LOCALE.name}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          setOpen((value) => !value)
          setSuggestion(undefined)
        }}
      >
        <Languages size={18} />
        <span className="language__current">{LOCALE.name}</span>
      </button>
      <ul id={menuId} className="language__menu" hidden={!open}>
        {LOCALES.map((locale) => (
          <li key={locale.id}>
            <a {...linkFor(locale)} aria-current={locale.id === LOCALE.id ? 'true' : undefined}>
              {locale.name}
              {locale.id === LOCALE.id && <Check size={16} aria-hidden="true" />}
            </a>
          </li>
        ))}
      </ul>
      {suggestion && !open && (
        <div className="language__offer">
          <a {...linkFor(suggestion)}>{suggestion.offer}</a>
          <button
            type="button"
            className="icon-btn"
            aria-label="留在这一页的语言"
            onClick={() => {
              rememberLocale(LOCALE.id)
              setSuggestion(undefined)
              buttonRef.current?.focus()
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
