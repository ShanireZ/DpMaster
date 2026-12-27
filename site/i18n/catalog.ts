import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { analyze } from './messages.ts'
import type { Message } from './messages.ts'

export const SITE_ROOT = resolve(import.meta.dirname, '..')
const SOURCE_ROOT = join(SITE_ROOT, 'src')
const CATALOG_ROOT = join(SOURCE_ROOT, 'locales')

/** 內部評審頁只有來源語言；測試不進產物；語言表用各語言自己的寫法。 */
const EXCLUDED = [
  /\.test\.tsx?$/,
  /^test\//,
  /^locales\//,
  /^i18n\/locales\.ts$/,
  /^pages\/BodyDemoStandardPage\.tsx$/,
]

/** 課文先於其他檔案：同一句話只留一份，歸給讀者最先看到的地方。 */
const ORDER = ['content/', 'pages/', 'data/', 'config/', 'lib/', 'components/layout/', 'components/feedback/', 'components/']

export function isTranslatable(relative: string): boolean {
  return /\.tsx?$/.test(relative) && !EXCLUDED.some((pattern) => pattern.test(relative))
}

export function sourceFiles(): string[] {
  const rank = (file: string) => {
    const index = ORDER.findIndex((prefix) => file.startsWith(prefix))
    return index < 0 ? ORDER.length : index
  }
  return globSync('**/*.{ts,tsx}', { cwd: SOURCE_ROOT })
    .map((file) => file.replaceAll('\\', '/'))
    .filter(isTranslatable)
    .sort((left, right) => rank(left) - rank(right) || (left < right ? -1 : 1))
}

export interface SourceMessages {
  /** 檔案 → 首次出現在那裡的訊息。同一句話全站只有一份譯文，比較用的字面值才不會兩邊不同。 */
  byFile: Map<string, Message[]>
  all: Map<string, Message>
  problems: string[]
}

export function collectMessages(): SourceMessages {
  const byFile = new Map<string, Message[]>()
  const all = new Map<string, Message>()
  const problems: string[] = []
  for (const file of sourceFiles()) {
    const analysis = analyze(file, readFileSync(join(SOURCE_ROOT, file), 'utf8'))
    problems.push(...analysis.problems)
    const fresh = analysis.messages.filter((message) => {
      if (all.has(message.text)) return false
      all.set(message.text, message)
      return true
    })
    if (fresh.length > 0) byFile.set(file, fresh)
  }
  return { byFile, all, problems }
}

export function readCatalog(locale: string): Map<string, string> {
  const root = join(CATALOG_ROOT, locale)
  const catalog = new Map<string, string>()
  if (!existsSync(root)) return catalog
  for (const file of globSync('**/*.json', { cwd: root }).sort()) {
    const entries: Record<string, string> = JSON.parse(readFileSync(join(root, file), 'utf8'))
    for (const [source, translation] of Object.entries(entries)) catalog.set(source, translation)
  }
  return catalog
}

/** 依目前的原始碼重排目錄：跟著訊息搬家，並丟掉原始碼裡已經沒有的句子。 */
export function writeCatalog(locale: string, catalog: ReadonlyMap<string, string>, source: SourceMessages): void {
  const root = join(CATALOG_ROOT, locale)
  // 先寫完再刪多餘的檔案：先清空整個目錄的話，中途一失敗就會丟掉還沒提交的譯文。
  const written = new Set<string>()
  for (const [file, messages] of source.byFile) {
    const entries = messages
      .filter((message) => catalog.has(message.text))
      .map((message) => [message.text, catalog.get(message.text)!])
    if (entries.length === 0) continue
    const path = join(root, `${file}.json`)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`, 'utf8')
    written.add(path)
  }
  for (const file of globSync('**/*.json', { cwd: root })) {
    if (!written.has(join(root, file))) rmSync(join(root, file))
  }
}
