import { JSDOM } from 'jsdom'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { LOCALES } from '../src/i18n/locales.ts'
import type { LocaleId } from '../src/i18n/locales.ts'
import { markdownAssetRelativePath } from '../src/lib/publicWebContract.ts'

/** Markdown 只有這三處文字不是來自頁面本身；依頁面的 lang 取用。 */
const WORDS: Record<LocaleId, { figure: string; stop: string; original: string }> = {
  'zh-Hans': { figure: '图示：', stop: '。', original: '在原页面查看完整互动内容' },
  'zh-Hant': { figure: '圖示：', stop: '。', original: '到原頁面看完整的互動內容' },
  en: { figure: 'Figure: ', stop: '. ', original: 'Open the interactive version of this page' },
  ja: { figure: '図：', stop: '。', original: '元のページでインタラクティブな内容を見る' },
  ko: { figure: '그림: ', stop: '. ', original: '원래 페이지에서 인터랙티브 버전 보기' },
  fr: { figure: 'Figure : ', stop: '. ', original: 'Ouvrir la version interactive de cette page' },
  de: { figure: 'Abbildung: ', stop: '. ', original: 'Interaktive Version dieser Seite öffnen' },
  es: { figure: 'Figura: ', stop: '. ', original: 'Abrir la versión interactiva de esta página' },
}

function wordsFor(document: Document) {
  const lang = document.documentElement.lang
  return WORDS[LOCALES.find((locale) => locale.lang === lang)?.id ?? 'zh-Hans']
}

export function originalPageLink(document: Document, canonical: string): string {
  return `[${wordsFor(document).original}](${canonical})`
}

const SKIPPED_TAGS = new Set([
  'button',
  'canvas',
  'form',
  'input',
  'nav',
  'noscript',
  'script',
  'select',
  'style',
  'template',
  'textarea',
])

interface RenderContext {
  canonical: string
  lastHeadingLevel: number
  words: { figure: string; stop: string }
  /** 程式碼原樣保留，正文裡只放記號，最後才換回來，才不會被空白整理去掉縮排。 */
  code: string[]
}

const CODE_MARK = '\uE000'
const INDENT_MARK = '\uE001'
/** 相鄰的行內元素在畫面上靠樣式隔開，純文字裡要補一個空白。 */
const INLINE_TAGS = new Set(['a', 'b', 'em', 'i', 'small', 'span', 'strong', 'time'])

interface MarkdownRepresentationInput {
  html: string
  canonical: string
  summary: string
}

interface MarkdownRepresentationTarget extends MarkdownRepresentationInput {
  outDir: string
  pathname: string
}

function compact(value: string): string {
  return value.replaceAll('\u2060', '').replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim()
}

function renderChildren(element: Element, context: RenderContext): string {
  let output = ''
  let previousInline = false
  for (const child of element.childNodes) {
    const text = renderNode(child, context)
    if (!text) continue
    const inline = child.nodeType === 1 && INLINE_TAGS.has((child as Element).tagName.toLowerCase())
    if (inline && previousInline && /\S$/.test(output) && /^\S/.test(text)) output += ' '
    output += text
    previousInline = inline
  }
  return output
}

function texFor(element: Element): string {
  return compact(
    element.querySelector('annotation[encoding="application/x-tex"]')?.textContent ?? '',
  )
}

function renderFigure(element: Element, context: RenderContext): string {
  const visual = element.querySelector('[role="img"][aria-label], svg[aria-label], .diagram[aria-label]')
  const image = element.querySelector('img[alt]:not([alt=""])')
  const caption = compact(element.querySelector('figcaption')?.textContent ?? '')
  const label = compact(visual?.getAttribute('aria-label') ?? image?.getAttribute('alt') ?? '')
  const description = [label, caption].filter(Boolean).join(/[.。！？!?]$/.test(label) ? context.words.stop.replace(/^[.。]/, '') : context.words.stop)
  if (description) return `\n\n> ${context.words.figure}${description}\n\n`
  return renderChildren(element, context)
}

function renderTable(element: Element, context: RenderContext): string {
  const rows = [...element.querySelectorAll('tr')].map((row) => (
    [...row.querySelectorAll(':scope > th, :scope > td')]
      .map((cell) => compact(renderChildren(cell, context)).replaceAll('|', '\\|'))
  )).filter((row) => row.length > 0)
  if (rows.length === 0) return ''
  const width = Math.max(...rows.map((row) => row.length))
  const normalized = rows.map((row) => [...row, ...Array(width - row.length).fill('')])
  return [
    '',
    `| ${normalized[0].join(' | ')} |`,
    `| ${Array(width).fill('---').join(' | ')} |`,
    ...normalized.slice(1).map((row) => `| ${row.join(' | ')} |`),
    '',
  ].join('\n')
}

function renderList(element: Element, context: RenderContext, ordered: boolean): string {
  const items = [...element.querySelectorAll(':scope > li')]
  return `\n${items.map((item, index) => {
    const marker = ordered ? `${index + 1}.` : '-'
    // 項目裡的標題和子清單各自成行，縮排對齊項目文字。
    const lines = renderChildren(item, context).split('\n').map((line) => (
      line.match(new RegExp(`^${INDENT_MARK}+`))?.[0] ?? '') + compact(line.replaceAll(INDENT_MARK, '')))
      .filter(Boolean)
    return `${marker} ${lines.join(`\n${INDENT_MARK.repeat(marker.length + 1)}`)}`
  }).join('\n')}\n\n`
}

function renderNode(node: Node, context: RenderContext): string {
  if (node.nodeType === 3) return node.nodeValue?.replace(/\s+/g, ' ') ?? ''
  if (node.nodeType !== 1) return ''

  const element = node as Element
  const tag = element.tagName.toLowerCase()
  if (
    SKIPPED_TAGS.has(tag)
    || element.hasAttribute('hidden')
    || element.getAttribute('aria-hidden') === 'true'
    || element.classList.contains('lesson-outline')
    // 提問與回答就是開頭的摘要；家族標籤在標題之前，讀起來像正文。
    || element.classList.contains('lesson-question')
    || element.classList.contains('typehead__eyebrow')
    || element.classList.contains('problems-hero__eyebrow')
  ) return ''

  if (element.classList.contains('katex-display')) {
    const tex = texFor(element)
    return tex ? `\n\n$$\n${tex}\n$$\n\n` : ''
  }
  if (element.classList.contains('katex')) {
    const tex = texFor(element)
    return tex ? `$${tex}$` : ''
  }

  if (tag === 'figure') return renderFigure(element, context)
  if (tag === 'table') return renderTable(element, context)
  if (tag === 'ul') return renderList(element, context, false)
  if (tag === 'ol') return renderList(element, context, true)
  if (tag === 'pre') {
    const code = (element.querySelector('code')?.textContent ?? element.textContent ?? '').trimEnd()
    const language = /#include\s*<|using\s+namespace\s+std/.test(code) ? 'cpp' : ''
    context.code.push(`\`\`\`${language}\n${code}\n\`\`\``)
    return `\n\n${CODE_MARK}${context.code.length - 1}${CODE_MARK}\n\n`
  }
  if (/^h[1-6]$/.test(tag)) {
    const sourceLevel = Number(tag[1])
    const level = context.lastHeadingLevel === 0
      ? 1
      : Math.min(sourceLevel, context.lastHeadingLevel + 1)
    context.lastHeadingLevel = level
    return `\n\n${'#'.repeat(level)} ${compact(renderChildren(element, context))}\n\n`
  }
  if (tag === 'p') return `\n\n${compact(renderChildren(element, context))}\n\n`
  if (tag === 'blockquote') {
    return `\n\n${compact(renderChildren(element, context)).split('\n').map((line) => `> ${line}`).join('\n')}\n\n`
  }
  if (tag === 'strong' || tag === 'b') return `**${compact(renderChildren(element, context))}**`
  if (tag === 'em' || tag === 'i') return `_${compact(renderChildren(element, context))}_`
  if (tag === 'code') return `\`${compact(element.textContent ?? '')}\``
  if (tag === 'br') return '\n'
  if (tag === 'hr') return '\n\n---\n\n'
  if (tag === 'a') {
    const label = compact(renderChildren(element, context))
    const href = element.getAttribute('href')
    if (!label || !href || /^javascript:/i.test(href)) return label
    return `[${label}](${new URL(href, context.canonical).href})`
  }
  if (tag === 'img') {
    const alt = compact(element.getAttribute('alt') ?? '')
    const src = element.getAttribute('src')
    if (!alt || !src) return ''
    return `![${alt}](${new URL(src, context.canonical).href})`
  }
  if (tag === 'svg' || element.getAttribute('role') === 'img') {
    const label = compact(element.getAttribute('aria-label') ?? '')
    return label ? `\n\n> ${context.words.figure}${label}\n\n` : ''
  }
  if (tag === 'summary') return `\n\n**${compact(renderChildren(element, context))}**\n\n`

  const rendered = renderChildren(element, context)
  if (['article', 'details', 'div', 'header', 'main', 'section'].includes(tag)) {
    return `\n${rendered}\n`
  }
  return rendered
}

export function renderMarkdownRepresentation({ html, canonical, summary }: MarkdownRepresentationInput): string {
  const document = new JSDOM(html).window.document
  const main = document.querySelector('main')
  if (!main) throw new Error(`Prerendered route ${canonical} is missing <main>`)

  const code: string[] = []
  const body = renderNode(main, { canonical, lastHeadingLevel: 0, words: wordsFor(document), code })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  // 先標題，再摘要，再正文：只讀開頭幾行也知道這頁講什麼、結論是什麼。
  const withSummary = summary ? body.replace(/^# .+$/m, (title) => `${title}\n\n> ${compact(summary)}`) : body
  const content = withSummary
    .replaceAll(INDENT_MARK, ' ')
    .replace(new RegExp(`${CODE_MARK}(\\d+)${CODE_MARK}`, 'g'), (_, index) => code[Number(index)])
  return `${content}\n\n---\n\n${originalPageLink(document, canonical)}\n`
}

export function writeMarkdownRepresentation({
  outDir,
  pathname,
  html,
  canonical,
  summary,
}: MarkdownRepresentationTarget): string {
  const relative = markdownAssetRelativePath(pathname)
  const output = join(outDir, relative)
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(
    output,
    renderMarkdownRepresentation({ html, canonical, summary }),
    'utf8',
  )
  return relative.replaceAll('\\', '/')
}
