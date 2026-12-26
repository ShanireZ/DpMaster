import { join } from 'node:path'
import type { Plugin } from 'vite'
import { getLocale, SOURCE_LOCALE } from '../src/i18n/locales.ts'
import { isTranslatable, readCatalog, SITE_ROOT } from './catalog.ts'
import { analyze } from './messages.ts'

const SOURCE_ROOT = `${join(SITE_ROOT, 'src').replaceAll('\\', '/')}/`

/**
 * 把一種語言的譯文直接寫進產物。讀者只下載自己那一種語言，執行時不查表。
 * 來源語言也經過同一步：去掉 JSX 換行在中文句子中間留下的空格。
 */
export function localePlugin(id: string = process.env.DP_LOCALE ?? SOURCE_LOCALE): Plugin {
  const locale = getLocale(id)
  const catalog = locale.id === SOURCE_LOCALE ? null : readCatalog(locale.id)
  const missing = new Set<string>()

  return {
    name: 'dp-locale',
    enforce: 'pre',
    config: () => ({ define: { __DP_LOCALE__: JSON.stringify(locale.id) } }),
    transform(code, moduleId) {
      const file = moduleId.replaceAll('\\', '/')
      if (!file.startsWith(SOURCE_ROOT) || !isTranslatable(file.slice(SOURCE_ROOT.length))) return null
      const analysis = analyze(file, code)
      const output = analysis.render(catalog && ((message) => {
        const translation = catalog.get(message)
        if (!translation) missing.add(message)
        return translation || message
      }))
      return output === code ? null : { code: output, map: null }
    },
    buildEnd() {
      if (missing.size === 0) return
      const text = `[i18n] ${locale.id}: ${missing.size} untranslated messages`
      if (process.env.DP_ALLOW_MISSING_TRANSLATIONS === '1') this.warn(text)
      else this.error(`${text}, first: ${[...missing][0].slice(0, 120)}`)
    },
  }
}
