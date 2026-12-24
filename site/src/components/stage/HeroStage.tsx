import { useState } from 'react'
import type { ReactNode } from 'react'
import { StageCanvas } from './StageCanvas.tsx'
import type { StageCanvasProps } from './StageCanvas.tsx'
import type { StageStatus } from './stageTypes.ts'

const NOTHING = null

/** 主視覺：children 是原本的圖，先畫出來、也是沒有 WebGL 時的樣子；立體畫面就緒後在同一位置淡入。 */
export function HeroStage({
  load,
  className,
  decorative = false,
  children,
}: {
  load: StageCanvasProps<null>['load']
  className: string
  decorative?: boolean
  children: ReactNode
}) {
  const [status, setStatus] = useState<StageStatus>('pending')
  return (
    <div className={`stage-hero ${className}`} data-stage={status} aria-hidden={decorative || undefined}>
      {children}
      <StageCanvas load={load} props={NOTHING} status={status} onStatus={setStatus} turns />
    </div>
  )
}
