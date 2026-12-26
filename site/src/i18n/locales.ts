/**
 * 語言清單與網址規則的唯一權威。用戶端、預繪製、Worker 與產生器共用，不相依 DOM。
 * 契約見 docs/engineering/internationalization.md。
 */
export interface LocaleDefinition {
  id: LocaleId
  /** 網址前綴；來源語言沒有前綴，既有網址不變。 */
  prefix: string
  /** `<html lang>`、hreflang 與 Content-Language 共用的標籤。 */
  lang: string
  ogLocale: string
  /** 選單裡用該語言自己的寫法。 */
  name: string
  /** 開到其他語言的頁面時，用讀者自己的語言提供連結。 */
  offer: string
}

export type LocaleId = 'zh-Hans' | 'zh-Hant' | 'en' | 'ja' | 'ko' | 'fr' | 'de' | 'es'

export const SOURCE_LOCALE = 'zh-Hans'

export const LOCALES: ReadonlyArray<LocaleDefinition> = Object.freeze([
  { id: 'zh-Hans', prefix: '', lang: 'zh-Hans', ogLocale: 'zh_CN', name: '简体中文', offer: '阅读简体中文版' },
  { id: 'zh-Hant', prefix: '/zh-tw', lang: 'zh-Hant-TW', ogLocale: 'zh_TW', name: '繁體中文', offer: '閱讀繁體中文版' },
  { id: 'en', prefix: '/en', lang: 'en', ogLocale: 'en_US', name: 'English', offer: 'Read in English' },
  { id: 'ja', prefix: '/ja', lang: 'ja', ogLocale: 'ja_JP', name: '日本語', offer: '日本語で読む' },
  { id: 'ko', prefix: '/ko', lang: 'ko', ogLocale: 'ko_KR', name: '한국어', offer: '한국어로 읽기' },
  { id: 'fr', prefix: '/fr', lang: 'fr', ogLocale: 'fr_FR', name: 'Français', offer: 'Lire en français' },
  { id: 'de', prefix: '/de', lang: 'de', ogLocale: 'de_DE', name: 'Deutsch', offer: 'Auf Deutsch lesen' },
  { id: 'es', prefix: '/es', lang: 'es', ogLocale: 'es_ES', name: 'Español', offer: 'Leer en español' },
])

export function getLocale(id: string): LocaleDefinition {
  const locale = LOCALES.find((entry) => entry.id === id)
  if (!locale) throw new Error(`Unknown locale: ${id}`)
  return locale
}

/** 首頁在有前綴的語言是 `/en`，不留結尾斜線。 */
export function localizedPath(path: string, prefix: string): string {
  return path === '/' ? prefix || '/' : `${prefix}${path}`
}

export function splitLocalePath(pathname: string): { locale: LocaleDefinition; path: string } {
  for (const locale of LOCALES) {
    if (!locale.prefix) continue
    if (pathname === locale.prefix) return { locale, path: '/' }
    if (pathname.startsWith(`${locale.prefix}/`)) {
      return { locale, path: pathname.slice(locale.prefix.length) }
    }
  }
  return { locale: LOCALES[0], path: pathname }
}

/** 瀏覽器偏好清單裡第一個站上有的語言；沒有就回傳 undefined。 */
export function preferredLocale(languages: ReadonlyArray<string>): LocaleDefinition | undefined {
  for (const language of languages) {
    const tag = language.toLowerCase()
    const primary = tag.split('-', 1)[0]
    const id = primary === 'zh'
      ? /hant|-(?:tw|hk|mo)\b/.test(tag) ? 'zh-Hant' : 'zh-Hans'
      : primary
    const locale = LOCALES.find((entry) => entry.id === id)
    if (locale) return locale
  }
  return undefined
}
