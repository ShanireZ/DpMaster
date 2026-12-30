import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DeferredGame } from './DeferredGame'

afterEach(() => vi.unstubAllGlobals())

it('starts the game when leaving and arriving reach it in one batch', () => {
  let deliver: (entries: { isIntersecting: boolean }[]) => void = () => {}
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof deliver) { deliver = callback }
    observe() {}
    disconnect() {}
  })
  render(<DeferredGame label="game"><p>board</p></DeferredGame>)

  act(() => deliver([{ isIntersecting: false }]))
  expect(screen.queryByText('board')).toBeNull()

  act(() => deliver([{ isIntersecting: false }, { isIntersecting: true }]))
  expect(screen.getByText('board')).toBeTruthy()
})
