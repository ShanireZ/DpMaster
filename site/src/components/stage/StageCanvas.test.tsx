import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StageCanvas } from './StageCanvas.tsx'
import type { SceneFactory } from './kit.ts'

const { mountStage } = vi.hoisted(() => ({ mountStage: vi.fn() }))
vi.mock('./runtime.ts', () => ({ mountStage }))

let approach: () => void = () => {}
const handle = { update: vi.fn(), recenter: vi.fn(), dispose: vi.fn() }
const scene = { default: (() => ({})) as unknown as SceneFactory<number> }
const settle = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 20))
})

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      approach = () => callback([{ isIntersecting: true }])
    }
    observe() {}
    disconnect() {}
  })
  mountStage.mockReset().mockReturnValue(handle)
  Object.values(handle).forEach((spy) => spy.mockReset())
})
afterEach(() => vi.unstubAllGlobals())

describe('StageCanvas', () => {
  it('downloads nothing until the canvas is near the viewport', async () => {
    const load = vi.fn(async () => scene)
    render(<StageCanvas load={load} props={1} status="pending" onStatus={() => {}} />)
    await settle()
    expect(load).not.toHaveBeenCalled()
    approach()
    await settle()
    expect(load).toHaveBeenCalledTimes(1)
    expect(mountStage).toHaveBeenCalledTimes(1)
  })

  it('reports failure when WebGL is missing or the download breaks', async () => {
    const onStatus = vi.fn()
    mountStage.mockReturnValue(null)
    render(<StageCanvas load={async () => scene} props={1} status="pending" onStatus={onStatus} />)
    approach()
    await settle()
    expect(onStatus).toHaveBeenLastCalledWith('failed')

    onStatus.mockReset()
    render(<StageCanvas load={() => Promise.reject(new Error('offline'))} props={1} status="pending" onStatus={onStatus} />)
    approach()
    await settle()
    expect(onStatus).toHaveBeenLastCalledWith('failed')
  })

  it('mounts nothing when the page is left before the download finishes', async () => {
    let finish: (value: typeof scene) => void = () => {}
    const onStatus = vi.fn()
    const load = () => new Promise<typeof scene>((resolve) => { finish = resolve })
    const { unmount } = render(<StageCanvas load={load} props={1} status="pending" onStatus={onStatus} />)
    approach()
    await settle()
    unmount()
    finish(scene)
    await settle()
    expect(mountStage).not.toHaveBeenCalled()
    expect(onStatus).not.toHaveBeenCalled()
  })

  it('mounts with the newest props, forwards later ones and frees the scene on leave', async () => {
    const load = async () => scene
    const onStatus = () => {}
    const view = (value: number) => <StageCanvas load={load} props={value} status="pending" onStatus={onStatus} />
    const { rerender, unmount } = render(view(1))
    rerender(view(2))
    approach()
    await settle()
    expect(mountStage.mock.calls[0][0].props).toBe(2)
    rerender(view(3))
    expect(handle.update).toHaveBeenLastCalledWith(3)
    unmount()
    expect(handle.dispose).toHaveBeenCalledTimes(1)
  })
})
