/**
 * 站內只有 C++ 範例，一條詞法規則就夠：產生靜態頁時就上好色，瀏覽器不必下載文法，
 * 也不會在捲到程式碼時停下來編譯規則。
 */
const KEYWORDS = new Set(`alignas alignof auto bool break case catch char class const constexpr continue
default delete do double else enum explicit extern false float for friend goto if inline int long mutable
namespace new noexcept nullptr operator private protected public register return short signed sizeof static
struct switch template this throw true try typedef typename union unsigned using virtual void volatile while`.split(/\s+/))

const TOKEN = new RegExp([
  String.raw`(?<com>\/\/[^\n]*|\/\*[\s\S]*?\*\/)`,
  String.raw`(?<pre>^[ \t]*#[ \t]*\w+)`,
  String.raw`(?<str>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|(?<=#[ \t]*include[ \t]*)<[^>\n]+>)`,
  String.raw`(?<num>\b(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)[uUlLfF]*\b)`,
  String.raw`(?<word>[A-Za-z_]\w*)`,
].join('|'), 'gm')

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function highlightCpp(code: string): string {
  let html = ''
  let last = 0
  for (const match of code.matchAll(TOKEN)) {
    const [text] = match
    const end = match.index + text.length
    const { com, pre, str, num } = match.groups!
    const kind = com ? 'com' : pre ? 'pre' : str ? 'str' : num ? 'num'
      : KEYWORDS.has(text) ? 'kw'
        : /^\s*\(/.test(code.slice(end, end + 4)) ? 'fn' : ''
    html += escape(code.slice(last, match.index))
    html += kind ? `<span class="tok-${kind}">${escape(text)}</span>` : escape(text)
    last = end
  }
  return html + escape(code.slice(last))
}
