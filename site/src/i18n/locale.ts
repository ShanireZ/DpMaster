import { getLocale, localizedPath, SOURCE_LOCALE } from './locales.ts'

declare const __DP_LOCALE__: string | undefined

/** 這份產物的語言。由建置時的 define 寫入；Node 腳本與單元測試直接讀原始碼，就是來源語言。 */
export const LOCALE = getLocale(typeof __DP_LOCALE__ === 'undefined' ? SOURCE_LOCALE : __DP_LOCALE__)

/** 站內路徑在這種語言下的完整網址。 */
export function siteUrl(origin: string, path: string): string {
  return `${origin}${localizedPath(path, LOCALE.prefix)}`
}
