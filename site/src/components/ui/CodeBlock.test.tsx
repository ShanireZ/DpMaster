import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import CodeBlock from './CodeBlock.tsx'

const program = (lines: number) => Array.from({ length: lines }, (_, i) => `int v${i} = ${i};`).join('\n')

describe('CodeBlock folding', () => {
  it('shows a short program whole, without a fold button', () => {
    render(<CodeBlock code={program(36)} />)
    expect(screen.queryAllByRole('button', { name: /展开全部/ })).toHaveLength(0)
  })

  it('folds a long program but keeps every line in the page', () => {
    const { container } = render(<CodeBlock code={program(37)} />)
    const code = container.querySelector('pre')!
    expect(code.className).toContain('codeblock__code--folded')
    expect(code.textContent).toContain('int v36 = 36;')

    const toggle = screen.getByRole('button', { name: '展开全部 37 行' })
    expect(toggle.getAttribute('aria-controls')).toBe(code.id)
    fireEvent.click(toggle)
    expect(code.className).not.toContain('codeblock__code--folded')
    expect(screen.getByRole('button', { name: '收起代码' }).getAttribute('aria-expanded')).toBe('true')
  })
})
