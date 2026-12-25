import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ListField, NumberField, NumberTable, TileField } from './fields.tsx'

function Numbers({ start }: { start: number[] }) {
  const [values, setValues] = useState(start)
  return (
    <>
      <ListField label="数组" values={values} min={1} max={20} least={1} most={6} selected={null} onSelect={() => {}} onChange={setValues} create={() => 5} />
      <button type="button" onClick={() => setValues([11, 12])}>换例子</button>
    </>
  )
}

function Items() {
  const [rows, setRows] = useState([{ w: 2 }, { w: 3 }])
  return (
    <>
      <NumberTable label="物品" unit="物品" columns={[{ key: 'w', label: '重量', min: 1, max: 9 }]} rows={rows} selected={null} onSelect={() => {}} onChange={setRows} />
      <button type="button" onClick={() => setRows([{ w: 7 }, { w: 8 }])}>换例子</button>
    </>
  )
}

function Word() {
  const [word, setWord] = useState('horse')
  return (
    <>
      <TileField
        label="字"
        tiles={word.split('')}
        selected={null}
        onSelect={() => {}}
        onType={(i, letter) => {
          if (!'abcdefghijklmnopqrstuvwxyz'.includes(letter)) return `只用英文字母，已保留 ${word[i]}`
          setWord(word.slice(0, i) + letter + word.slice(i + 1))
          return null
        }}
        onStep={() => {}}
      />
      <p>{word}</p>
      <button type="button" onClick={() => setWord('flaw')}>换例子</button>
    </>
  )
}

describe('a rejected value', () => {
  it('stops looking wrong once the field is back to the kept value, but still says why', async () => {
    const user = userEvent.setup()
    render(<Numbers start={[3, 4]} />)
    const field = screen.getByRole('spinbutton', { name: '第 1 个' })
    await user.click(field)
    await user.clear(field)
    await user.type(field, '99')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    await user.tab()
    expect(field).toHaveValue('3')
    expect(field).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByRole('status')).toHaveTextContent('已保留 3')
  })

  it.each([
    ['list', <Numbers key="list" start={[3, 4]} />, '第 1 个'],
    ['table', <Items key="table" />, '物品 1 重量'],
  ])('drops its message when another example replaces the value (%s)', async (_, ui, name) => {
    const user = userEvent.setup()
    render(ui)
    const field = screen.getByRole('spinbutton', { name })
    await user.click(field)
    await user.clear(field)
    await user.type(field, '99')
    expect(screen.getByRole('status')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '换例子' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('drops its message when its own entry is removed', async () => {
    const user = userEvent.setup()
    render(<Numbers start={[3, 3]} />)
    const field = screen.getByRole('spinbutton', { name: '第 2 个' })
    await user.click(field)
    await user.clear(field)
    await user.type(field, '99')
    await user.click(screen.getByRole('button', { name: '删掉第 2 个' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('drops a tile message when another word replaces the tile', async () => {
    const user = userEvent.setup()
    render(<Word />)
    fireEvent.change(screen.getByLabelText('字第 1 个'), { target: { value: '7' } })
    expect(screen.getByRole('status')).toHaveTextContent('已保留 h')
    await user.click(screen.getByRole('button', { name: '换例子' }))
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('dragging a number', () => {
  it('ends when the button was released somewhere else', () => {
    const change = vi.fn()
    render(<NumberField label="重量" value={2} min={1} max={60} onChange={change} />)
    const field = screen.getByRole('spinbutton', { name: '重量' })
    field.setPointerCapture = vi.fn()
    const at = (clientX: number, buttons: number) => ({ pointerId: 1, button: 0, buttons, clientX })
    fireEvent.pointerDown(field, at(100, 1))
    fireEvent.pointerMove(field, at(140, 0))
    expect(change).not.toHaveBeenCalled()

    fireEvent.pointerDown(field, at(100, 1))
    fireEvent.pointerMove(field, at(140, 1))
    expect(change).toHaveBeenCalledWith(7)
  })
})

it('keeps one letter per tile when several are pasted', () => {
  render(<Word />)
  fireEvent.change(screen.getByLabelText('字第 1 个'), { target: { value: 'abch' } })
  expect(screen.getByText('corse')).toBeVisible()
})
