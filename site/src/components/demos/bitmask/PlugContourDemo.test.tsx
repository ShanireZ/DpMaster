import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import PlugContourDemo from './PlugContourDemo.tsx'

beforeAll(() => {
  // 舞台只在接近視窗時才掛上；這裡沒有排版，兩個觀察器都不會觸發。
  const Observer = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('IntersectionObserver', Observer)
})

describe('PlugContourDemo', () => {
  it('walks a real tiling cell by cell and recounts when an obstacle moves', async () => {
    const user = userEvent.setup()
    const { container } = render(<PlugContourDemo />)
    const results = () => [...container.querySelectorAll('.demo-console__result')].map((line) => line.textContent).join('')

    expect(container.querySelector('.playback__count')?.textContent?.replaceAll(' ', '')).toBe('1/12')
    expect(results()).toContain('新开一对括号')
    expect(results()).toContain('共有 2 种铺法')

    await user.click(screen.getByRole('button', { name: '下一步' }))
    expect(container.querySelector('.playback__count')?.textContent?.replaceAll(' ', '')).toBe('2/12')

    const grid = screen.getByRole('group', { name: /障碍/ })
    await user.click(within(grid).getByRole('button', { name: '第 1 行第 1 列' }))
    expect(results()).toContain('铺不成')
    await user.click(within(grid).getByRole('button', { name: '第 1 行第 2 列' }))
    expect(results()).toContain('共有 1 种铺法')
    expect(container.querySelector('.playback__count')?.textContent?.replaceAll(' ', '')).toBe('1/12')
  })
})
