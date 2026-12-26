import assert from 'node:assert/strict'
import test from 'node:test'
import { collectMessages } from '../i18n/catalog.ts'
import { analyze, lostSpace, validateTranslation } from '../i18n/messages.ts'
import type { Message } from '../i18n/messages.ts'
import { localizedPath, LOCALES, preferredLocale, splitLocalePath } from '../src/i18n/locales.ts'

const render = (source: string, table: Record<string, string>) => (
  analyze('sample.tsx', source).render((message) => {
    assert.ok(message in table, `unexpected message ${JSON.stringify(message)}`)
    return table[message]
  }))
const texts = (source: string) => analyze('sample.tsx', source).messages.map((message) => message.text)

test('a paragraph with inline elements, formulas and values is one message', () => {
  const source = `const a = <p>前 <strong>{n} 件</strong> 装进 <M>{'j'}</M> 的容量，得 {f(n)}。</p>`
  assert.deepEqual(texts(source), ['前 <1>{{0}} 件</1> 装进 $j$ 的容量，得 {{1}}。'])
  // 換語序、單複數與引號都要能安全放回去。
  const output = render(source, {
    '前 <1>{{0}} 件</1> 装进 $j$ 的容量，得 {{1}}。': 'With capacity $j$, the <1>first {{0}} {{0#item|items}}</1> "give" {{1}}.',
  })
  assert.match(output, /\{"With capacity "\}<M>\{'j'\}<\/M>\{"\u2060, the "\}<strong>\{"first "\}\{n\}\{" "\}\{__dpPlural\(n, "item", "items"\)\}<\/strong>\{" \\"give\\" "\}\{f\(n\)\}/)
  assert.match(output, /import \{ plural as __dpPlural \}/)
})

test('strings, templates, attributes and nested expressions are translated in place', () => {
  const output = render('const a = <i title="提示">{ok ? `共 ${n} 步` : \'没有\'}</i>', {
    提示: 'Tip "x"', '共 {{0}} 步': '{{0}} `steps`', 没有: 'None',
  })
  assert.equal(output, 'const a = <i title={"Tip \\"x\\""}>{ok ? `${n} \\`steps\\`` : "None"}</i>')
})

test('only comments inside a C++ sample are messages; the program is untouched', () => {
  const source = 'const CODE = `\nint main()\n{\n    f(1);   // 初始化\n    puts("a\\\\n");\n}`'
  assert.deepEqual(texts(source), ['初始化'])
  assert.equal(render(source, { 初始化: 'set up' }), source.replace('初始化', 'set up'))
})

test('the source language only loses the space a line break leaves between Chinese words', () => {
  const source = 'const a = <p>\n  不记历史、\n  只记 <b>状态</b>\n  和 x\n  y。\n</p>'
  assert.equal(analyze('sample.tsx', source).render(null), 'const a = <p>\n  不记历史、只记 <b>状态</b>\n  和 x\n  y。\n</p>')
})

test('punctuation never wraps onto a line of its own after a formula', () => {
  const source = `const a = <p>（<M>{'n'}</M>，<b>x</b>。</p>`
  assert.equal(analyze('sample.tsx', source).render(null), `const a = <p>（\u2060<M>{'n'}</M>\u2060，<b>x</b>。</p>`)
  assert.match(render(source, { '（$n$，<1>x</1>。': '($n$), <1>x</1>.' }), /\{"\(\u2060"\}<M>\{'n'\}<\/M>\{"\u2060\), "\}/)
})

test('values marked i18n-keep and console messages are never translated', () => {
  assert.deepEqual(texts("const a = '内容错漏' /* i18n-keep */\nconsole.error('出错')"), [])
})

test('a translation that loses or invents markup is rejected', () => {
  const message: Message = { text: '<1>共</1> $n$ 件 {{0}}', hints: ['n'], kind: 'text' }
  assert.deepEqual(validateTranslation(message, '$n$ <1>items</1> {{0}}'), [])
  for (const bad of ['', 'items $n$ {{0}}', '<1>items</1> {{0}}', '<1>items</1> $n$', '<1>items</1> $n$ $m$ {{0}}', '</1>items<1> $n$ {{0}}']) {
    assert.notDeepEqual(validateTranslation(message, bad), [], bad)
  }
})

test('a fragment that continues keeps its space where words are separated by spaces', () => {
  const joint: Message = { text: '、', hints: [], kind: 'string' }
  assert.equal(lostSpace('de', joint, ','), true)
  assert.equal(lostSpace('de', joint, ', '), false)
  assert.equal(lostSpace('ja', joint, '、'), false)
  assert.equal(lostSpace('en', { ...joint, text: '其中：', kind: 'text' }, 'Where:'), false)
})

test('every message in the site can be extracted without ambiguous syntax', () => {
  const source = collectMessages()
  assert.deepEqual(source.problems, [])
  assert.ok(source.all.size > 4000)
})

test('locale paths round-trip and never swallow a course URL', () => {
  for (const locale of LOCALES) {
    for (const path of ['/', '/part/e', '/part/e/basic', '/problems']) {
      const split = splitLocalePath(localizedPath(path, locale.prefix))
      assert.deepEqual([split.locale.id, split.path], [locale.id, path])
    }
  }
  assert.equal(splitLocalePath('/energy').locale.id, 'zh-Hans')
  assert.equal(preferredLocale(['pt-BR', 'zh-HK', 'en'])?.id, 'zh-Hant')
  assert.equal(preferredLocale(['zh-CN'])?.id, 'zh-Hans')
  assert.equal(preferredLocale(['pt'])?.id, undefined)
})
