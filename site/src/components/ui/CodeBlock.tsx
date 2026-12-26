import { useId, useMemo, useState } from 'react'
import { Copy, Check, ChevronDown, ExternalLink } from 'lucide-react'
import { highlightCpp } from '../../lib/cppHighlight.ts'
import './codeblock.css'

const FOLD_ABOVE = 36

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
  // 長程式先收起：讀者多半先看轉移，再決定要不要讀完整程式。內容仍在頁面裡，找得到也複製得到。
  const lines = src.split('\n').length
  const foldable = lines > FOLD_ABOVE
  const [open, setOpen] = useState(false)
  const codeId = useId()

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
      <pre id={codeId} className={`codeblock__code${foldable && !open ? ' codeblock__code--folded' : ''}`}>
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
      {foldable && (
        <button
          type="button"
          className="codeblock__fold"
          aria-expanded={open}
          aria-controls={codeId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? '收起代码' : `展开全部 ${lines} 行`}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
