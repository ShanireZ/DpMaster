import type { Page } from '@playwright/test'

/** 讓頁面拿不到 WebGL：立體畫面起不來，才輪到原本的圖。 */
export const refuseWebGL = (page: Page) => page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    return kind.startsWith('webgl') ? null : Reflect.apply(original, this, [kind, ...rest])
  } as typeof original
})
