import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StageFigure } from './StageFigure.tsx'
import { StageTable } from './StageTable.tsx'
import { knapsack2D } from '../demos/knapsack/solvers.ts'
import type { StageCanvasProps } from './StageCanvas.tsx'

const { canvas } = vi.hoisted(() => ({ canvas: { props: null as StageCanvasProps<never> | null } }))
vi.mock('./StageCanvas.tsx', () => ({
  StageCanvas: (props: StageCanvasProps<never>) => {
    // 表格旁的實物小景也用同一個元件；這裡只記主畫面。
    if (!Object.hasOwn(Object(props.props), 'prop')) canvas.props = props
    return <canvas data-stage-status={props.status} aria-hidden="true" />
  },
}))

const ITEMS = [{ w: 2, v: 3 }, { w: 3, v: 4 }]
const status = (next: 'ready' | 'failed') => act(async () => canvas.props!.onStatus(next))
const currentText = () => document.querySelector('td[aria-current="step"]')?.textContent ?? null
const hidden = (selector: string) => document.querySelector(selector)!.parentElement!.classList.contains('stage-hidden')

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => vi.unstubAllGlobals())

describe('StageTable', () => {
  it('shows the real table until the scene is ready, and again when it is lost', async () => {
    render(<StageTable model={knapsack2D(ITEMS, 5)} />)
    expect(hidden('.stage-grid')).toBe(false)
    expect(screen.queryByRole('button', { name: '俯视' }) === null).toBe(true)
    await status('ready')
    expect(hidden('.stage-grid')).toBe(true)
    await status('failed')
    expect(hidden('.stage-grid')).toBe(false)
  })

  it('opens the table on request and keeps it on the same step as the scene', async () => {
    const user = userEvent.setup()
    render(<StageTable model={knapsack2D(ITEMS, 5)} />)
    await status('ready')
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: '下一步' }))
    expect((canvas.props!.props as { index: number }).index).toBe(4)
    await user.click(screen.getByRole('button', { name: '查看数据表' }))
    expect(hidden('.stage-grid')).toBe(false)
    expect(currentText() === null).toBe(false)
  })

  it('jumps to the step that wrote the picked cell', async () => {
    const model = knapsack2D(ITEMS, 5)
    render(<StageTable model={model} />)
    await status('ready')
    await act(async () => canvas.props!.onPick?.(model.cols * 2 + 5))
    const cell = document.querySelector<HTMLTableCellElement>('td[aria-current="step"]')!
    expect([(cell.parentElement as HTMLTableRowElement).sectionRowIndex, cell.cellIndex - 1]).toEqual([2, 5])
    expect(currentText()).toBe('7')
  })

  it('goes back to the first step when the numbers change', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<StageTable model={knapsack2D(ITEMS, 5)} />)
    await status('ready')
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: '下一步' }))
    await act(async () => rerender(<StageTable model={knapsack2D(ITEMS, 9)} />))
    expect((canvas.props!.props as { index: number }).index).toBe(0)
    expect(document.querySelectorAll('.stage-grid thead th').length).toBe(10)
  })
})

describe('StageFigure', () => {
  it('offers the data table with or without the scene', async () => {
    const user = userEvent.setup()
    render(
      <StageFigure
        load={async () => ({ default: (() => ({})) as never })}
        props={1}
        flat={<svg />}
        table={{ caption: '节点数据', head: ['节点', '值'], rows: [[1, 4], [2, 6]] }}
        height={300}
      />,
    )
    await status('failed')
    const table = screen.getByRole('table', { name: '节点数据' })
    expect(within(table).getAllByRole('row').length).toBe(3)
    expect(hidden('.stage-data')).toBe(true)
    await user.click(screen.getByRole('button', { name: '查看数据表' }))
    expect(hidden('.stage-data')).toBe(false)
  })
})
