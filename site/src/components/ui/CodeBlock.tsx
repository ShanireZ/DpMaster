import { useMemo, useState } from 'react'
import { Copy, Check, ExternalLink } from 'lucide-react'
import { highlightCpp } from '../../lib/cppHighlight.ts'
import './codeblock.css'

export default function CodeBlock({
  code,
  luogu,
  title,
}: {
  code: string
  luogu?: string
  title?: string
}) {
  const src = code.replace(/^\n+|\n+$/g, '')
  const html = useMemo(() => highlightCpp(src), [src])
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(src)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="codeblock">
      <div className="codeblock__bar">
        <span className="codeblock__title">{title ?? 'C++'}</span>
        <div className="codeblock__actions">
          {luogu && (
            <a className="cb-btn" href={`https://www.luogu.com.cn/problem/${luogu}`} target="_blank" rel="noreferrer">
              在洛谷打开 {luogu} <ExternalLink size={13} />
            </a>
          )}
          <button type="button" className="cb-btn" onClick={copy}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? '已复制' : '复制'}
          </button>
        </div>
      </div>
      <pre className="codeblock__code">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  )
}
