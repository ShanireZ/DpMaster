import type { Page } from '@playwright/test'

/**
 * 收集頁面的錯誤與警告。無顯示卡的測試機以軟體算 WebGL，瀏覽器會自行印出驅動的效能提示
 * （GL Driver Message … GPU stall due to ReadPixels），那不是網站的輸出。
 */
export function collectProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return
    if (message.text().includes('GL Driver Message')) return
    problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(error.message))
  return problems
}
