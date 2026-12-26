// 建置產物的 HTML 合同門禁。
//
// 1. 每條預繪製路由都要落成 `<route>.html` 與 `<route>/index.html` 兩份，加上
//    首頁的 index.html 和真實 404.html —— Worker 的靜態資源綁定按這兩種形態命中。
// 2. 任何 HTML 都不得包含手動注入的 Cloudflare Web Analytics beacon：
//    Cloudflare 代理會自動注入，手動再來一份就是重複統計。

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { extname, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { JSDOM } from 'jsdom'
import { markdownAssetRelativePath } from '../src/lib/publicWebContract.ts'
import { PRERENDER_PATHS, PUBLIC_PATHS } from '../src/lib/publicRoutes.ts'
import { leftoverSource } from '../i18n/messages.ts'
import { getLocale, LOCALES, localizedPath, SOURCE_LOCALE, splitLocalePath } from '../src/i18n/locales.ts'
import { originalPageLink, renderMarkdownRepresentation } from './markdown-representation.mts'

const MANUAL_BEACON_MARKERS = Object.freeze([
  '<!-- Cloudflare Web Analytics -->',
  'static.cloudflareinsights.com',
  'data-cf-beacon',
])

function htmlFilesUnder(root: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name)
    if (entry.isDirectory()) files.push(...htmlFilesUnder(path))
    else if (entry.isFile() && extname(entry.name) === '.html') files.push(path)
  }
  return files
}

function filesUnder(root: string, extension: string): string[] {
  if (!existsSync(root)) return []
  const files: string[] = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name)
    if (entry.isDirectory()) files.push(...filesUnder(path, extension))
    else if (entry.isFile() && extname(entry.name) === extension) files.push(path)
  }
  return files
}

function htmlAssetRelativePath(pathname: string): string {
  return pathname === '/' ? 'index.html' : `${pathname.slice(1)}/index.html`
}

function hasLegalHeadingHierarchy(markdown: string): boolean {
  const levels: number[] = []
  let fence: string | null = null
  for (const line of markdown.split('\n')) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (marker) {
      if (fence === null) fence = marker
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null
      continue
    }
    if (fence !== null) continue
    const level = /^(#{1,6})\s+\S/.exec(line)?.[1].length
    if (level !== undefined) levels.push(level)
  }
  if (levels.length === 0 || levels[0] !== 1) return false
  if (levels.filter((level) => level === 1).length !== 1) return false
  return levels.slice(1).every((level, index) => level <= levels[index] + 1)
}

function markdownLinkTargets(markdown: string): string[] {
  return [...markdown.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)]
    .map((match) => match[1])
}

export function expectedHtmlCount() {
  // 每條路由兩份 HTML，只有網站根目錄的首頁是一份；每種語言再加一個 404.html；內部評審頁只有來源語言。
  return LOCALES.reduce((sum, locale) => {
    const paths = locale.id === SOURCE_LOCALE ? PRERENDER_PATHS : PUBLIC_PATHS
    return sum + paths.length * 2 + 1
  }, -1)
}

const LOCALIZED_PUBLIC_PATHS = LOCALES.flatMap((locale) => (
  PUBLIC_PATHS.map((path) => localizedPath(path, locale.prefix))))

/** 兩個不同的中文詞可能譯成同一個詞，標題就會重複自己。 */
export function repeatedTitlePart(title: string): string | undefined {
  const parts = title.split(' · ')
  return parts.find((part, index) => parts.indexOf(part) !== index)
}

/** 漏譯的句子在建置時會擋下；這裡再從讀者看到的頁面確認一次，連屬性和 head 都算。 */
export function untranslatedText(document: Document, localeId: string): string[] {
  if (localeId === SOURCE_LOCALE) return []
  const pattern = leftoverSource(localeId)
  // 語言選單以各語言自己的名稱列出，帶著自己的 lang。
  for (const element of document.querySelectorAll('.language [lang]')) element.remove()
  const found = new Set<string>()
  const add = (text: string | null) => {
    if (text && pattern.test(text)) found.add(text.replace(/\s+/g, ' ').trim().slice(0, 80))
  }
  const visit = (node: Node) => {
    if (node.nodeType === 3) add(node.textContent)
    if (node.nodeType === 1) {
      for (const name of ['aria-label', 'alt', 'title', 'placeholder', 'content']) add((node as Element).getAttribute(name))
    }
    node.childNodes.forEach(visit)
  }
  visit(document.documentElement)
  return [...found]
}

export function checkMarkdownRepresentations({
  dir = resolve('dist'),
  paths = LOCALIZED_PUBLIC_PATHS,
  /** 逐頁細查的範圍；檔案有無一律對照整份 paths。 */
  inspect = paths,
  origin = 'https://dp.round1.cc',
}: { dir?: string; paths?: string[]; inspect?: string[]; origin?: string } = {}) {
  const representationRoot = join(dir, '_representations', 'markdown')
  const actual = filesUnder(representationRoot, '.md')
    .map((path) => relative(dir, path).replaceAll('\\', '/'))
    .sort()
  const expected = paths.map(markdownAssetRelativePath).sort()
  const actualSet = new Set(actual)
  const expectedSet = new Set(expected)
  const publicPathSet = new Set(paths)
  const errors = []

  for (const path of expected.filter((path) => !actualSet.has(path))) {
    errors.push(`Markdown representation is missing: ${path}`)
  }
  for (const path of actual.filter((path) => !expectedSet.has(path))) {
    errors.push(`Markdown representation is unexpected: ${path}`)
  }

  for (const pathname of inspect) {
    const relativeMarkdown = markdownAssetRelativePath(pathname)
    if (!actualSet.has(relativeMarkdown)) continue
    const markdownPath = join(dir, relativeMarkdown)
    const markdown = readFileSync(markdownPath, 'utf8')
    const canonical = `${origin}${pathname}`
    const htmlPath = join(dir, htmlAssetRelativePath(pathname))

    if (!/^#\s+\S/m.test(markdown)) {
      errors.push(`Markdown representation has no heading: ${relativeMarkdown}`)
    } else if (!hasLegalHeadingHierarchy(markdown)) {
      errors.push(`Markdown representation has an illegal heading hierarchy: ${relativeMarkdown}`)
    }
    if (/<(?:script|style|button|input|textarea|select|form)\b/i.test(markdown)) {
      errors.push(`Markdown representation contains browser-only markup: ${relativeMarkdown}`)
    }
    if (/\/_representations\/markdown\//i.test(markdown)) {
      errors.push(`Markdown representation leaks an internal representation path: ${relativeMarkdown}`)
    }
    for (const target of markdownLinkTargets(markdown)) {
      let url
      try {
        url = new URL(target, canonical)
      } catch {
        errors.push(`Markdown representation has an invalid public link: ${relativeMarkdown} -> ${target}`)
        continue
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        errors.push(`Markdown representation has an invalid public link: ${relativeMarkdown} -> ${target}`)
        continue
      }
      if (url.origin !== origin || publicPathSet.has(url.pathname)) continue
      let assetPath = null
      try {
        assetPath = join(dir, decodeURIComponent(url.pathname).replace(/^\/+/, ''))
      } catch {
        // The URL parsed, but an invalid percent escape still makes the target unusable.
      }
      if (!assetPath || !existsSync(assetPath)) {
        errors.push(`Markdown representation has an unresolved same-origin link: ${relativeMarkdown} -> ${url.href}`)
      }
    }
    if (!existsSync(htmlPath)) {
      errors.push(`Markdown representation has no matching HTML asset: ${relativeMarkdown}`)
    } else {
      const html = readFileSync(htmlPath, 'utf8')
      const document = new JSDOM(html).window.document
      if (!markdown.includes(originalPageLink(document, canonical))) {
        errors.push(`Markdown representation lacks its canonical interactive-content link: ${relativeMarkdown}`)
      }
      const { locale } = splitLocalePath(pathname)
      if (document.documentElement.lang && document.documentElement.lang !== locale.lang) {
        errors.push(`${pathname} is marked as ${document.documentElement.lang}, not ${locale.lang}`)
      }
      const summary = document.querySelector('meta[name="abstract"]')?.getAttribute('content') ?? ''
      const expected = renderMarkdownRepresentation({ html, canonical, summary })
      const repeated = renderMarkdownRepresentation({ html, canonical, summary })
      if (expected !== repeated) {
        errors.push(`Markdown representation is not deterministic: ${relativeMarkdown}`)
      }
      if (markdown !== expected) {
        errors.push(`Markdown representation does not match semantic HTML: ${relativeMarkdown}`)
      }
      if (Buffer.byteLength(markdown) >= Buffer.byteLength(html) / 2) {
        errors.push(`Markdown representation is not compact enough: ${relativeMarkdown}`)
      }
      const doubled = repeatedTitlePart(document.title)
      if (doubled) errors.push(`${pathname} repeats "${doubled}" in its title`)
      for (const text of untranslatedText(document, locale.id)) errors.push(`${pathname} is not fully translated: ${text}`)
    }
  }

  return { ok: errors.length === 0, markdownFiles: actual.length, errors }
}

export function checkBuildHtml({ dir = resolve('dist') } = {}) {
  const htmlFiles = htmlFilesUnder(dir)
  const expected = expectedHtmlCount()
  const markdown = checkMarkdownRepresentations({ dir, inspect: [] })
  const errors = [...markdown.errors]

  if (htmlFiles.length !== expected) {
    errors.push(`HTML count ${htmlFiles.length} does not match ${expected}`)
  }

  for (const path of htmlFiles) {
    const html = readFileSync(path, 'utf8')
    const leaked = MANUAL_BEACON_MARKERS.filter((marker) => html.includes(marker))
    if (leaked.length > 0) {
      errors.push(`Manual Web Analytics beacon leaked into ${path}: ${leaked.join(', ')}`)
    }
  }

  return {
    ok: errors.length === 0,
    htmlFiles: htmlFiles.length,
    markdownFiles: markdown.markdownFiles,
    errors,
  }
}

const LOCALE_FLAG = '--locale'

/** 逐頁檢查要開上千份 jsdom 文件，同一個處理程序會用光記憶體；一種語言一個，四個一起跑。 */
async function inspectLocales(): Promise<string[]> {
  const queue = LOCALES.map(({ id }) => id)
  const errors: string[] = []
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const { stdout } = await promisify(execFile)(process.execPath, [import.meta.filename, LOCALE_FLAG, id], { maxBuffer: 64 * 1024 * 1024 })
      errors.push(...JSON.parse(stdout) as string[])
    }
  }))
  return errors
}

async function main() {
  const flag = process.argv.indexOf(LOCALE_FLAG)
  if (flag > 0) {
    const { id, prefix } = getLocale(process.argv[flag + 1])
    const inspect = PUBLIC_PATHS.map((path) => localizedPath(path, prefix))
    const { errors } = checkMarkdownRepresentations({ inspect })
    // 檔案缺漏由主程序報一次就好。
    const own = errors.filter((error) => !/^Markdown representation is (missing|unexpected):/.test(error))
    console.log(JSON.stringify(own.map((error) => `${id}: ${error}`)))
    return
  }

  const result = checkBuildHtml()
  result.errors.push(...await inspectLocales())
  if (result.errors.length > 0) {
    for (const error of result.errors) console.error(`[html] ${error}`)
    process.exitCode = 1
    return
  }
  console.log(
    `[html] ${result.htmlFiles} pages and ${result.markdownFiles} compact Markdown representations passed`,
  )
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) await main()
