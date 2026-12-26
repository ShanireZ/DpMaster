import { describe, expect, it } from 'vitest'
import { highlightCpp } from './cppHighlight.ts'

const text = (html: string) => {
  const box = document.createElement('div')
  box.innerHTML = html
  return box.textContent
}
const kinds = (code: string) => {
  const box = document.createElement('div')
  box.innerHTML = highlightCpp(code)
  return [...box.querySelectorAll('span')].map((span) => [span.className, span.textContent])
}

describe('highlightCpp', () => {
  it('marks each kind of token and leaves the rest as plain text', () => {
    expect(kinds('for (int i = 1; i <= 0x1F; i++) f[i] = max(a, 1e9); // 逐格')).toEqual([
      ['tok-kw', 'for'], ['tok-kw', 'int'], ['tok-num', '1'], ['tok-num', '0x1F'],
      ['tok-fn', 'max'], ['tok-num', '1e9'], ['tok-com', '// 逐格'],
    ])
  })

  it('treats a directive, its header and a trailing comment separately', () => {
    expect(kinds('#include <iostream> // io\n#define N 5')).toEqual([
      ['tok-pre', '#include'], ['tok-str', '<iostream>'], ['tok-com', '// io'],
      ['tok-pre', '#define'], ['tok-num', '5'],
    ])
  })

  it('does not look inside strings and comments', () => {
    expect(kinds('puts("a // \\" b"); /* int\n for */ char c = \'\\\'\';')).toEqual([
      ['tok-fn', 'puts'], ['tok-str', '"a // \\" b"'], ['tok-com', '/* int\n for */'],
      ['tok-kw', 'char'], ['tok-str', "'\\''"],
    ])
  })

  it('keeps every character and escapes markup', () => {
    const code = 'vector<int> a; if (x < y && y > 3) cout << "<b>&amp;</b>";\n\tint z1 = x2;'
    expect(text(highlightCpp(code))).toBe(code)
    expect(highlightCpp('a < b && c')).toBe('a &lt; b &amp;&amp; c')
  })
})
