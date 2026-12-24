import { useMemo, useState } from 'react'
import { StageCanvas } from './StageCanvas.tsx'
import type { SceneFactory } from './kit.ts'
import type { StageProp, StageStatus } from './stageTypes.ts'

type LoadProp = () => Promise<{ default: SceneFactory<never> }>

const LOADERS: Record<StageProp['kind'], LoadProp> = {
  pack: () => import('./scenes/pack.ts'),
  beads: () => import('./scenes/beads.ts'),
  piles: () => import('./scenes/piles.ts'),
  field: () => import('./scenes/field.ts'),
}

/** 表旁的情境道具。它只重述表格與講解已經說過的事，所以對讀屏隱藏。 */
export function StageProps({ prop, step, stepMs }: { prop: StageProp; step: number; stepMs: number }) {
  const [status, setStatus] = useState<StageStatus>('pending')
  const props = useMemo(() => ({ prop, step, stepMs }) as never, [prop, step, stepMs])
  return (
    <div className="stage-prop" data-stage={status} data-stage-prop={prop.kind}>
      <StageCanvas load={LOADERS[prop.kind]} props={props} status={status} onStatus={setStatus} turns />
    </div>
  )
}
