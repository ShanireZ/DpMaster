import type { ReactNode } from 'react'
import type { LoadHero } from './heroScenes.ts'
import { useHeroStage } from './useHeroStage.tsx'

/** 主視覺：畫面從空白自己組起來。children 是原本的圖，只有立體畫面起不來時才下載。 */
export function HeroStage({ load, className, children }: { load: LoadHero; className: string; children: ReactNode }) {
  const { status, canvas, tools } = useHeroStage(load, { turns: true })
  return (
    <div className={`stage-hero ${className}`} data-stage={status}>
      {status === 'failed' && children}
      {canvas}
      {tools}
    </div>
  )
}
