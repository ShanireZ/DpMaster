import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ErrorBoundary from './ErrorBoundary.tsx'

const analytics = vi.hoisted(() => ({ trackAnalyticsEvent: vi.fn() }))
vi.mock('../../analytics/index.ts', () => analytics)
const recovery = vi.hoisted(() => ({
  isRecoveryReloadPending: vi.fn(() => false),
  reloadForModuleRecovery: vi.fn(),
}))
vi.mock('../../app/preloadRecovery.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../app/preloadRecovery.ts')>(),
  ...recovery,
}))

describe('ErrorBoundary diagnostics', () => {
  // 同一次失敗先到 `vite:preloadError`：那條路徑已經用掉額度並開始刷新。邊界若把它
  // 報成 exhausted，告警就會說「已退回人工路徑」，而頁面其實正在自動恢復。
  it('reports a module failure as auto_reload while the preload path is already reloading', () => {
    const error = new TypeError('Failed to fetch dynamically imported module: https://dp.round1.cc/assets/matrix-F74-OKRd.js')
    function Broken(): never { throw error }
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    window.sessionStorage.clear()
    window.sessionStorage.setItem('dp:preload-recovery:local:/', '1')
    recovery.isRecoveryReloadPending.mockReturnValue(true)
    try {
      render(<ErrorBoundary><Broken /></ErrorBoundary>)
      expect(analytics.trackAnalyticsEvent).toHaveBeenCalledWith({
        event: 'client_error',
        path: '/',
        metadata: expect.objectContaining({ source: 'react_boundary', recovery: 'auto_reload' }),
      })
      expect(recovery.reloadForModuleRecovery).not.toHaveBeenCalled()
    } finally {
      consoleError.mockRestore()
      analytics.trackAnalyticsEvent.mockClear()
      recovery.isRecoveryReloadPending.mockReturnValue(false)
      window.sessionStorage.clear()
    }
  })

  it('takes the shared reload itself when no reload is under way', () => {
    const error = new TypeError('Unable to preload CSS for https://dp.round1.cc/assets/PartPage-DfIYeER2.css')
    function Broken(): never { throw error }
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    window.sessionStorage.clear()
    try {
      render(<ErrorBoundary><Broken /></ErrorBoundary>)
      expect(analytics.trackAnalyticsEvent).toHaveBeenCalledWith({
        event: 'client_error',
        path: '/',
        metadata: expect.objectContaining({ source: 'react_boundary', recovery: 'auto_reload' }),
      })
      expect(recovery.reloadForModuleRecovery).toHaveBeenCalledTimes(1)
      expect(window.sessionStorage.getItem('dp:preload-recovery:local:/')).toBe('1')
    } finally {
      consoleError.mockRestore()
      analytics.trackAnalyticsEvent.mockClear()
      recovery.reloadForModuleRecovery.mockClear()
      window.sessionStorage.clear()
    }
  })

  it('reports the actual throw location and leaves non-module failures on the manual path', () => {
    const error = new TypeError("Cannot read properties of null (reading 'tagName')")
    error.stack = `TypeError: ${error.message}\n    at mount (${window.location.origin}/assets/catalog-hash.js:2:100072)`
    function Broken(): never { throw error }
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    window.sessionStorage.clear()
    try {
      render(<ErrorBoundary><Broken /></ErrorBoundary>)
      expect(screen.getByRole('alert')).toHaveTextContent(error.message)
      expect(analytics.trackAnalyticsEvent).toHaveBeenCalledWith({
        event: 'client_error',
        path: '/',
        metadata: expect.objectContaining({
          source: 'react_boundary',
          message: error.message,
          frame: '/assets/catalog-hash.js:2:100072',
          recovery: 'none',
        }),
      })
      expect(Object.keys(window.sessionStorage)).toEqual([])
    } finally {
      consoleError.mockRestore()
      analytics.trackAnalyticsEvent.mockClear()
    }
  })
})
