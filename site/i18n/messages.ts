import { parseSync } from 'oxc-parser'

/**
 * 從一份 TS/TSX 原始碼取出要翻譯的訊息，並把譯文放回同一個位置。
 * 抽取、建置與檢查共用這一套規則，因此不會出現「抽得到、換不回去」的訊息。
 *
 * 訊息寫法：`<1>…</1>`、`<2/>` 是行內元素，`$…$` 是行內公式，`{{0}}` 是運算式，
 * `{{0#item|items}}` 依數量挑單複數。
 */
export interface Message {
  text: string
  /** `{{n}}` 對應的原始碼，給譯者看上下文。 */
  hints: string[]
  kind: 'text' | 'string' | 'comment'
}

export type Translate = (message: string) => string

interface Node {
  type: string
  start: number
  end: number
  [key: string]: unknown
}

interface Edit {
  start: number
  end: number
  render: () => string
}

type Token =
  | { kind: 'text'; value: string }
  | { kind: 'math'; tex: string; start: number; end: number }
  | { kind: 'value'; index: number; node: Node }
  | { kind: 'element'; index: number; open: [number, number]; close?: [number, number]; children: Token[] }

/** 漢字、中日韓標點與全形符號，外加破折號：出現任何一個就要翻譯。 */
const NEEDS_TRANSLATION = /[\u2014\u2e80-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/
const CJK = '[\\u2014\\u2018-\\u201d\\u2026\\u2e80-\\u303f\\u3400-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef]'
const CJK_BREAK = new RegExp(`(?<=${CJK})[ \\t]*\\n\\s*(?=${CJK})`, 'g')
const RESERVED = /<\/?\d+\/?>|\{\{\d+[#}]/
/** 同一行有這個註解的字串不翻譯：送往伺服器的值在每種語言都相同。 */
const KEEP = 'i18n-keep'

export function needsTranslation(text: string): boolean {
  return NEEDS_TRANSLATION.test(text)
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: '\u00a0' }

function decodeEntities(text: string): string {
  return text.replace(/&([a-z]+);/g, (entity, name: string) => {
    const character = ENTITIES[name]
    if (character === undefined) throw new Error(`Unsupported JSX entity ${entity}`)
    return character
  })
}

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as Node).type === 'string'
}

function unwrap(node: Node): Node {
  let current = node
  while (current.type === 'ParenthesizedExpression') current = current.expression as Node
  return current
}

function plainString(node: Node): string | undefined {
  const value = unwrap(node)
  if (value.type === 'Literal' && typeof value.value === 'string') return value.value
  if (value.type === 'TemplateLiteral' && (value.expressions as Node[]).length === 0) {
    return ((value.quasis as Node[])[0].value as { cooked: string }).cooked
  }
  return undefined
}

/** JSX 的空白規則；中文之間的換行不留空格，瀏覽器才不會在句子中間多出一格。 */
export function cleanJsxText(raw: string): string {
  const joined = raw.replace(CJK_BREAK, '')
  const lines = joined.split(/\r\n|\n|\r/)
  return lines
    .map((line, index) => {
      let text = line.replaceAll('\t', ' ')
      if (index > 0) text = text.trimStart()
      if (index < lines.length - 1) text = text.trimEnd()
      return text
    })
    .filter(Boolean)
    .map(decodeEntities)
    .join(' ')
}

function mathSource(node: Node): string | undefined {
  if (node.type !== 'JSXElement') return undefined
  const opening = node.openingElement as Node
  const name = opening.name as Node
  if (name.type !== 'JSXIdentifier' || name.name !== 'M') return undefined
  if ((opening.attributes as Node[]).length > 0) return undefined
  const children = node.children as Node[]
  if (children.length !== 1) return undefined
  const [child] = children
  const tex = child.type === 'JSXText'
    ? child.value as string
    : child.type === 'JSXExpressionContainer' ? plainString(child.expression as Node) : undefined
  if (tex === undefined || needsTranslation(tex) || tex.includes('$') || tex.includes('\n')) return undefined
  return tex
}

/**
 * 公式排出來是行內方塊，瀏覽器允許在它前後斷行，句號因此會單獨掉到下一行。
 * 依 CSS Text 規範，只有不可斷的 WORD JOINER 擋得住。
 */
const JOINER = '\u2060'
const CLOSING = /^[，。、；：？！）」』》,.;:?!)\]]/
const OPENING = /[（「『《(]$/

function glue(text: string, afterMath: boolean, beforeMath: boolean): string {
  return (afterMath && CLOSING.test(text) ? JOINER : '') + text + (beforeMath && OPENING.test(text) ? JOINER : '')
}

function isCode(text: string): boolean {
  return text.includes('\n') && /[;{}]\s*(?:\/\/|\n)/.test(text)
}

const COMMENT = /(\/\/[ \t]*)([^\n]*?)([ \t]*)(?=\n|$)/g

function serialize(tokens: Token[]): string {
  return tokens.map((token) => {
    if (token.kind === 'text') return token.value
    if (token.kind === 'math') return `$${token.tex}$`
    if (token.kind === 'value') return `{{${token.index}}}`
    if (token.children.length === 0) return `<${token.index}/>`
    return `<${token.index}>${serialize(token.children)}</${token.index}>`
  }).join('')
}

function quoteTemplate(text: string): string {
  return text.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${')
}

const PLACEHOLDER = /\{\{(\d+)(?:#([^|{}]*)\|([^|{}]*))?\}\}/g

export interface Analysis {
  messages: Message[]
  /** 出現在比較、switch 或物件鍵裡的字面值；換掉之後兩邊必須仍然相同。 */
  problems: string[]
  render: (translate: Translate | null) => string
}

export function analyze(filename: string, source: string): Analysis {
  const parsed = parseSync(filename, source)
  if (parsed.errors.length > 0) {
    throw new Error(`${filename}: ${parsed.errors[0].message}`)
  }
  const messages: Message[] = []
  const problems: string[] = []
  const translationEdits: Edit[] = []
  const sourceEdits: Edit[] = []
  const keepLines = new Set<number>()
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length
  for (const comment of parsed.comments) {
    if (comment.value.includes(KEEP)) keepLines.add(lineOf(comment.start))
  }
  const kept = (node: Node) => keepLines.size > 0 && keepLines.has(lineOf(node.start))

  let translate: Translate | null = null
  let usesPlural = false

  const add = (message: Message, node: Node) => {
    if (RESERVED.test(message.text.replace(/<\/?\d+\/?>|\{\{\d+\}\}/g, ''))) {
      problems.push(`${filename}:${lineOf(node.start)} reserved placeholder syntax`)
    }
    messages.push(message)
  }

  function applyEdits(start: number, end: number): string {
    let output = ''
    let cursor = start
    for (const edit of translate ? translationEdits : sourceEdits) {
      if (edit.start < cursor || edit.end > end) continue
      output += source.slice(cursor, edit.start) + edit.render()
      cursor = edit.end
    }
    return output + source.slice(cursor, end)
  }

  function renderText(text: string, values: Map<number, string>): string {
    // 交給字串字面值輸出，譯文裡的引號、大括號與角括號都不必逃逸。
    const parts: string[] = []
    let cursor = 0
    const pushText = (value: string) => {
      if (value) parts.push(`{${JSON.stringify(value)}}`)
    }
    for (const match of text.matchAll(PLACEHOLDER)) {
      pushText(text.slice(cursor, match.index))
      cursor = match.index + match[0].length
      const value = values.get(Number(match[1]))
      if (value === undefined) throw new Error(`${filename}: unknown placeholder ${match[0]}`)
      if (match[2] === undefined) parts.push(value)
      else {
        usesPlural = true
        parts.push(`{__dpPlural(${value.slice(1, -1)}, ${JSON.stringify(match[2])}, ${JSON.stringify(match[3])})}`)
      }
    }
    pushText(text.slice(cursor))
    return parts.join('')
  }

  function renderJsx(tokens: Token[], translated: string): string {
    const values = new Map<number, string>()
    const elements = new Map<number, Extract<Token, { kind: 'element' }>>()
    const math = new Map<string, string>()
    const visit = (list: Token[]) => {
      for (const token of list) {
        if (token.kind === 'value') values.set(token.index, applyEdits(token.node.start, token.node.end))
        else if (token.kind === 'math') math.set(token.tex, source.slice(token.start, token.end))
        else if (token.kind === 'element') {
          elements.set(token.index, token)
          visit(token.children)
        }
      }
    }
    visit(tokens)
    const parts = translated.split(/(<\/?\d+\/?>|\$[^$]+\$)/)
    const isMath = (part: string | undefined) => part !== undefined && /^\$[^$]+\$$/.test(part)
    return parts
      .map((part, index) => {
        const tag = /^<(\/?)(\d+)(\/?)>$/.exec(part)
        if (tag) {
          const element = elements.get(Number(tag[2]))
          if (!element) throw new Error(`${filename}: unknown element ${part}`)
          if (tag[3]) return applyEdits(element.open[0], element.open[1])
            + (element.close ? source.slice(...element.close) : '')
          return tag[1] ? source.slice(...element.close!) : applyEdits(...element.open)
        }
        if (part.length > 2 && part.startsWith('$') && part.endsWith('$')) {
          const element = math.get(part.slice(1, -1))
          if (element === undefined) throw new Error(`${filename}: unknown formula ${part}`)
          return element
        }
        return renderText(glue(part, isMath(parts[index - 1]), isMath(parts[index + 1])), values)
      })
      .join('')
  }

  function tokenize(children: Node[], state: { element: number; value: number; hints: string[] }): Token[] {
    const tokens: Token[] = []
    const pushText = (value: string) => {
      const last = tokens.at(-1)
      if (last?.kind === 'text') last.value += value
      else if (value) tokens.push({ kind: 'text', value })
    }
    for (const child of children) {
      if (child.type === 'JSXText') {
        pushText(cleanJsxText(child.value as string))
      } else if (child.type === 'JSXExpressionContainer') {
        const expression = child.expression as Node
        if (expression.type === 'JSXEmptyExpression') continue
        const text = plainString(expression)
        if (text !== undefined) pushText(text)
        else {
          tokens.push({ kind: 'value', index: state.value++, node: child })
          state.hints.push(source.slice(expression.start, expression.end).replace(/\s+/g, ' ').slice(0, 80))
        }
      } else if (child.type === 'JSXElement' || child.type === 'JSXFragment') {
        const tex = mathSource(child)
        if (tex !== undefined) {
          tokens.push({ kind: 'math', tex, start: child.start, end: child.end })
          continue
        }
        const opening = (child.openingElement ?? child.openingFragment) as Node
        const closing = (child.closingElement ?? child.closingFragment) as Node | null
        const index = ++state.element
        const inner = child.children as Node[]
        // 公式元件整個保留；它自己的中文由字串規則處理。
        const isFormula = child.type === 'JSXElement'
          && ['M', 'MB'].includes((opening.name as Node).name as string)
        if (isFormula || !closing) {
          tokens.push({ kind: 'element', index, open: [child.start, child.end], children: [] })
        } else {
          const nested = tokenize(inner, state)
          tokens.push({
            kind: 'element',
            index,
            open: [opening.start, opening.end],
            close: [closing.start, closing.end],
            children: nested,
          })
        }
      }
    }
    return tokens
  }

  /** 只有直接含中文文字的元素才成為一則訊息；純容器往下找。 */
  function hasDirectText(children: Node[]): boolean {
    return children.some((child) => child.type === 'JSXText' && needsTranslation(cleanJsxText(child.value as string)))
  }

  function textNodes(children: Node[]): [text: Node, previous?: Node, next?: Node][] {
    return children.flatMap((child, index) => {
      if (child.type === 'JSXText') return [[child, children[index - 1], children[index + 1]]]
      if (child.type === 'JSXElement' || child.type === 'JSXFragment') return textNodes(child.children as Node[])
      return []
    })
  }

  function visitAttributesAndValues(tokens: Token[]) {
    for (const token of tokens) {
      if (token.kind === 'value') walk(token.node.expression as Node, token.node)
      if (token.kind === 'element') visitAttributesAndValues(token.children)
    }
  }

  function visitJsx(node: Node): boolean {
    const children = node.children as Node[]
    if (!hasDirectText(children)) return false
    const state = { element: 0, value: 0, hints: [] as string[] }
    const tokens = tokenize(children, state)
    const text = serialize(tokens)
    const lead = /^\s*/.exec(text)![0]
    const tail = /\s*$/.exec(text)![0]
    const message = text.trim()
    add({ text: message, hints: state.hints, kind: 'text' }, node)
    // 來源語言只處理斷行，其餘保持原樣。
    for (const [child, previous, next] of textNodes(children)) {
      const raw = child.value as string
      const joined = glue(
        raw.replace(CJK_BREAK, ''),
        previous !== undefined && mathSource(previous) !== undefined,
        next !== undefined && mathSource(next) !== undefined,
      )
      if (joined !== raw) sourceEdits.push({ start: child.start, end: child.end, render: () => joined })
    }
    translationEdits.push({
      start: children[0].start,
      end: children.at(-1)!.end,
      render: () => renderJsx(tokens, lead + translate!(message) + tail),
    })
    const openings = (list: Node[]) => {
      for (const child of list) {
        if (child.type !== 'JSXElement' && child.type !== 'JSXFragment') continue
        if (child.type === 'JSXElement') {
          for (const attribute of (child.openingElement as Node).attributes as Node[]) walk(attribute, child)
        }
        if (mathSource(child) !== undefined) continue
        const name = child.type === 'JSXElement' ? ((child.openingElement as Node).name as Node).name : undefined
        if (name === 'M' || name === 'MB') for (const inner of child.children as Node[]) walk(inner, child)
        else openings(child.children as Node[])
      }
    }
    openings(children)
    visitAttributesAndValues(tokens)
    return true
  }

  function visitString(node: Node, parent: Node | undefined) {
    if (node.type === 'Literal') {
      const pattern = (node.regex as { pattern: string } | undefined)?.pattern
      if (pattern && needsTranslation(pattern) && !kept(node)) problems.push(`${filename}:${lineOf(node.start)} Chinese in a regular expression`)
      if (typeof node.value !== 'string' || !needsTranslation(node.value) || kept(node)) return
      if (parent?.type === 'Property' && parent.key === node && parent.value !== node) {
        problems.push(`${filename}:${lineOf(node.start)} Chinese object key ${node.value}`)
        return
      }
      const message = node.value
      add({ text: message, hints: [], kind: 'string' }, node)
      const attribute = parent?.type === 'JSXAttribute'
      translationEdits.push({
        start: node.start,
        end: node.end,
        render: () => {
          const text = JSON.stringify(translate!(message))
          return attribute ? `{${text}}` : text
        },
      })
      return
    }
    const quasis = node.quasis as Array<Node & { value: { cooked: string } }>
    const expressions = node.expressions as Node[]
    for (const expression of expressions) walk(expression, node)
    const raw = quasis.map((quasi) => quasi.value.cooked)
    if (!raw.some(needsTranslation) || kept(node)) return
    if (raw.some((part) => part === null)) return
    if (expressions.length === 0 && isCode(raw[0])) {
      const code = raw[0]
      const outside = code.replace(COMMENT, '')
      if (needsTranslation(outside)) problems.push(`${filename}:${lineOf(node.start)} Chinese outside // comments in code`)
      for (const match of code.matchAll(COMMENT)) {
        if (needsTranslation(match[2])) add({ text: match[2], hints: [], kind: 'comment' }, node)
      }
      translationEdits.push({
        // TS 語法樹的 TemplateElement 範圍含反引號，改用整個樣板的內側。
        start: node.start + 1,
        end: node.end - 1,
        render: () => quoteTemplate(code.replace(COMMENT, (_all, head: string, body: string, tail: string) => (
          head + (needsTranslation(body) ? translate!(body) : body) + tail))),
      })
      return
    }
    const message = raw.map((part, index) => index < expressions.length ? `${part}{{${index}}}` : part).join('')
    const hints = expressions.map((expression) => (
      source.slice(expression.start, expression.end).replace(/\s+/g, ' ').slice(0, 80)))
    add({ text: message, hints, kind: 'string' }, node)
    translationEdits.push({
      start: node.start,
      end: node.end,
      render: () => {
        const translated = translate!(message)
        let output = '`'
        let cursor = 0
        for (const match of translated.matchAll(PLACEHOLDER)) {
          output += quoteTemplate(translated.slice(cursor, match.index))
          cursor = match.index + match[0].length
          const expression = expressions[Number(match[1])]
          if (!expression) throw new Error(`${filename}: unknown placeholder ${match[0]}`)
          const value = applyEdits(expression.start, expression.end)
          if (match[2] === undefined) output += `\${${value}}`
          else {
            usesPlural = true
            output += `\${__dpPlural(${value}, ${JSON.stringify(match[2])}, ${JSON.stringify(match[3])})}`
          }
        }
        return `${output}${quoteTemplate(translated.slice(cursor))}\``
      },
    })
  }

  function walk(node: Node, parent?: Node): void {
    if (node.type === 'ImportDeclaration' || node.type === 'TSLiteralType') return
    if (node.type === 'CallExpression') {
      const callee = node.callee as Node
      // 主控台訊息給維護者看，不翻譯。
      if (callee.type === 'MemberExpression' && (callee.object as Node).name === 'console') return
      const method = callee.type === 'MemberExpression' ? (callee.property as Node).name as string : ''
      if (['includes', 'startsWith', 'endsWith', 'indexOf', 'split', 'replace', 'replaceAll'].includes(method)) {
        const text = plainString((node.arguments as Node[])[0] ?? node)
        if (text && needsTranslation(text)) problems.push(`${filename}:${lineOf(node.start)} Chinese text matched by ${method}()`)
      }
    }
    if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
      if (node.type === 'JSXElement') {
        for (const attribute of (node.openingElement as Node).attributes as Node[]) walk(attribute, node)
      }
      if (!visitJsx(node)) for (const child of node.children as Node[]) walk(child, node)
      return
    }
    if (node.type === 'Literal' || node.type === 'TemplateLiteral') {
      visitString(node, parent)
      return
    }
    if (node.type === 'TaggedTemplateExpression') {
      const quasi = node.quasi as Node
      const cooked = (quasi.quasis as Array<{ value: { raw: string } }>).map((part) => part.value.raw).join('')
      if (needsTranslation(cooked)) problems.push(`${filename}:${lineOf(node.start)} Chinese in a tagged template`)
      for (const expression of quasi.expressions as Node[]) walk(expression, quasi)
      return
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent') continue
      if (Array.isArray(value)) {
        for (const entry of value) if (isNode(entry)) walk(entry, node)
      } else if (isNode(value)) walk(value, node)
    }
  }

  walk(parsed.program as unknown as Node)
  for (const list of [translationEdits, sourceEdits]) {
    list.sort((left, right) => left.start - right.start || right.end - left.end)
  }

  return {
    messages,
    problems,
    render(nextTranslate) {
      translate = nextTranslate
      usesPlural = false
      const output = applyEdits(0, source.length)
      return usesPlural
        ? `${output}\nimport { plural as __dpPlural } from '/src/i18n/plural.ts'\n`
        : output
    },
  }
}

/** 譯文缺了或多了標記就回傳原因；空陣列代表可以安全放回原始碼。 */
export function validateTranslation(message: Message, translation: string): string[] {
  const errors: string[] = []
  if (!translation.trim()) return ['empty']
  const tags = (text: string) => [...text.matchAll(/<\/?\d+\/?>/g)].map((match) => match[0]).sort()
  if (tags(message.text).join() !== tags(translation).join()) {
    errors.push(`tags ${tags(message.text).join(' ')} != ${tags(translation).join(' ')}`)
  } else {
    const stack: string[] = []
    for (const [, close, id, self] of translation.matchAll(/<(\/?)(\d+)(\/?)>/g)) {
      if (self) continue
      if (!close) stack.push(id)
      else if (stack.pop() !== id) errors.push('tags are not nested')
    }
  }
  const values = (text: string) => [...new Set([...text.matchAll(/\{\{(\d+)[^}]*\}\}/g)].map((match) => match[1]))].sort()
  if (values(message.text).join() !== values(translation).join()) {
    errors.push(`placeholders ${values(message.text).join(' ')} != ${values(translation).join(' ')}`)
  }
  if (RESERVED.test(translation.replace(PLACEHOLDER, '').replace(/<\/?\d+\/?>/g, ''))) errors.push('malformed placeholder')
  if (message.kind === 'text') {
    const math = (text: string) => [...new Set([...text.matchAll(/\$[^$]+\$/g)].map((match) => match[0]))].sort()
    const expected = math(message.text)
    const actual = math(translation)
    const missing = expected.filter((tex) => !actual.includes(tex))
    const extra = actual.filter((tex) => !expected.includes(tex))
    if (missing.length > 0) errors.push(`missing formula ${missing.join(' ')}`)
    if (extra.length > 0) errors.push(`unknown formula ${extra.join(' ')}`)
  } else if (message.text.includes('\\')) {
    const commands = (text: string) => [...text.matchAll(/\\[a-zA-Z]+/g)].map((match) => match[0]).sort().join(' ')
    if (commands(message.text) !== commands(translation)) errors.push('TeX commands differ')
  }
  if (message.kind === 'comment' && translation.includes('\n')) errors.push('comment has a line break')
  return errors
}

/** 以逗號、分號、冒號或頓號結尾的字串會接上下一段；用空格分詞的語言要自己帶空格。 */
export function lostSpace(localeId: string, message: Message, translation: string): boolean {
  if (localeId === 'zh-Hant' || localeId === 'ja') return false
  return message.kind === 'string' && /[，；：、]$/.test(message.text) && !/\s$/.test(translation)
}

/** 日文與正體中文也用漢字，只能抓簡化字形；其餘語言不該出現任何漢字或中文標點。 */
const FOREIGN = /[\p{Script=Han}\u3001\u3002\u300c-\u300f\uff01\uff08-\uff0c\uff1a\uff1b\uff1f]/u
const SIMPLIFIED_ONLY = /[这们为时说进过态转让从长问题价边归递项样树结单选择图对应组际误写读记满围区间将码阵]/u

export function leftoverSource(localeId: string): RegExp {
  if (localeId === 'zh-Hant') return SIMPLIFIED_ONLY
  // 日文的「対応、組、写、満、区間、将、様、読、記」有自己的字形或與簡體同形，只留日文絕不使用的字。
  return localeId === 'ja' ? /[这们为时说进过态转让从长问题价边归递项样树结单选择图]/u : FOREIGN
}
