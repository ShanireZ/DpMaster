// 譯文工作台：check 是門禁；export / import 讓譯者只寫譯文，不必重抄原文。
//
//   node scripts/i18n.mts check
//   node scripts/i18n.mts export --locale en --out <dir> [--files content/b] [--chars 9000]
//   node scripts/i18n.mts verify --locale en --from <dir>
//   node scripts/i18n.mts import --locale en --from <dir>
//   node scripts/i18n.mts prune
//
// export 每塊寫一個 `NN.src.txt`，一行一則：`編號| 原文`。譯者交回同編號的 `NN.<locale>.txt`。

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { collectMessages, readCatalog, writeCatalog } from '../i18n/catalog.ts'
import type { SourceMessages } from '../i18n/catalog.ts'
import type { Message } from '../i18n/messages.ts'
import { leftoverSource, lostSpace, validateTranslation } from '../i18n/messages.ts'
import { LOCALES, SOURCE_LOCALE } from '../src/i18n/locales.ts'

const TARGETS = LOCALES.filter((locale) => locale.id !== SOURCE_LOCALE).map((locale) => locale.id)

function problemsOf(locale: string, message: Message, translation: string): string[] {
  const leftover = leftoverSource(locale).exec(translation)?.[0]
  return [
    ...validateTranslation(message, translation),
    ...(leftover ? [`leftover source character ${leftover}`] : []),
    ...(lostSpace(locale, message, translation) ? ['needs a trailing space'] : []),
  ]
}

export function checkCatalog(locale: string, source: SourceMessages): string[] {
  const catalog = readCatalog(locale)
  const errors: string[] = []
  for (const [file, messages] of source.byFile) {
    for (const message of messages) {
      const translation = catalog.get(message.text)
      if (translation === undefined) {
        errors.push(`${file}: missing: ${message.text}`)
        continue
      }
      for (const error of problemsOf(locale, message, translation)) {
        errors.push(`${file}: ${error}: ${message.text}`)
      }
    }
  }
  for (const text of catalog.keys()) {
    if (!source.all.has(text)) errors.push(`stale: ${text}`)
  }
  return errors
}

const encode = (text: string) => text.replaceAll('\n', '⏎')
const decode = (text: string) => text.replaceAll('⏎', '\n')

function exportChunks(locale: string, out: string, prefix: string, limit: number, source: SourceMessages) {
  const catalog = readCatalog(locale)
  mkdirSync(out, { recursive: true })
  let chunk: string[] = []
  let size = 0
  let line = 0
  let count = 0
  const flush = () => {
    if (line === 0) return
    count += 1
    writeFileSync(join(out, `${String(count).padStart(2, '0')}.src.txt`), `${chunk.join('\n')}\n`, 'utf8')
    chunk = []
    size = 0
    line = 0
  }
  for (const [file, messages] of source.byFile) {
    const open = messages.filter((message) => file.startsWith(prefix) && !catalog.get(message.text))
    if (open.length === 0) continue
    if (size > limit * 0.6) flush()
    chunk.push(`## ${file}`)
    for (const message of open) {
      if (size > limit) {
        flush()
        chunk.push(`## ${file}`)
      }
      line += 1
      const hints = message.hints.length > 0 ? `  ⟦${message.hints.map((hint, index) => `${index}=${hint}`).join('; ')}⟧` : ''
      const mark = message.kind === 'comment' ? '//' : ''
      chunk.push(`${line}|${mark} ${encode(message.text)}${hints}`)
      size += message.text.length
    }
  }
  flush()
  console.log(`[i18n] ${locale}: ${count} chunks in ${out}`)
}

/** 行首編號對照原文；提示與註解記號只給譯者看，不屬於訊息。 */
function parseLines(text: string): Map<number, string> {
  const lines = new Map<number, string>()
  for (const line of text.split(/\r?\n/)) {
    const match = /^(\d+)\|(?:\/\/)?[ ]?(.*)$/.exec(line)
    if (match) lines.set(Number(match[1]), decode(match[2].replace(/\s*⟦.*⟧\s*$/, '')))
  }
  return lines
}

function importChunks(locale: string, from: string, source: SourceMessages, save: boolean): number {
  const catalog = readCatalog(locale)
  let imported = 0
  let unknown = 0
  const errors: string[] = []
  for (const name of readdirSync(from).filter((entry) => entry.endsWith('.src.txt')).sort()) {
    const target = join(from, name.replace('.src.txt', `.${locale}.txt`))
    if (!existsSync(target)) continue
    const translations = parseLines(readFileSync(target, 'utf8'))
    for (const [line, text] of parseLines(readFileSync(join(from, name), 'utf8'))) {
      const message = source.all.get(text)
      if (!message) {
        unknown += 1
        continue
      }
      const translation = translations.get(line)
      const problems = translation === undefined ? ['missing line'] : problemsOf(locale, message, translation)
      if (problems.length > 0) errors.push(`${name}:${line} ${problems.join('; ')}\n    ${text}\n    ${translation ?? ''}`)
      else {
        catalog.set(text, translation!)
        imported += 1
      }
    }
  }
  if (save) writeCatalog(locale, catalog, source)
  for (const error of errors) console.error(`[i18n] ${error}`)
  if (unknown > 0) console.warn(`[i18n] ${locale}: ${unknown} lines match no current source message and were skipped`)
  console.log(`[i18n] ${locale}: ${save ? 'imported' : 'verified'} ${imported}, rejected ${errors.length}`)
  return errors.length
}

function main(): number {
  const { positionals: [command], values } = parseArgs({
    allowPositionals: true,
    options: {
      locale: { type: 'string' },
      out: { type: 'string' },
      from: { type: 'string' },
      files: { type: 'string', default: '' },
      chars: { type: 'string', default: '9000' },
    },
  })
  const source = collectMessages()
  if (source.problems.length > 0) {
    for (const problem of source.problems) console.error(`[i18n] ${problem}`)
    return 1
  }
  if (command === 'export' && values.locale && values.out) {
    exportChunks(values.locale, resolve(values.out), values.files, Number(values.chars), source)
    return 0
  }
  if ((command === 'import' || command === 'verify') && values.locale && values.from) {
    return importChunks(values.locale, resolve(values.from), source, command === 'import') > 0 ? 1 : 0
  }
  if (command === 'prune') {
    for (const locale of TARGETS) writeCatalog(locale, readCatalog(locale), source)
    return 0
  }
  if (command === 'check') {
    let failed = false
    for (const locale of TARGETS) {
      const errors = checkCatalog(locale, source)
      failed ||= errors.length > 0
      for (const error of errors.slice(0, 20)) console.error(`[i18n] ${locale}: ${error}`)
      console.log(`[i18n] ${locale}: ${source.all.size} messages, ${errors.length} problems`)
    }
    return failed ? 1 : 0
  }
  console.error('Usage: node scripts/i18n.mts check | export | verify | import | prune (see the file header)')
  return 2
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) process.exitCode = main()
