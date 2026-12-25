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
  tracks: () => import('./scenes/tracks.ts'),
  bars: () => import('./scenes/bars.ts'),
  map: () => import('./scenes/map.ts'),
}

/** 表旁的情境道具。它只重述表格與講解已經說過的事，所以對讀屏隱藏。 */
export function StageProps({ prop, step, stepMs, selected, onSelect }: {
  prop: StageProp
  step: number
  stepMs: number
  selected: number | null
  onSelect?: (id: number) => void
}) {
  const [status, setStatus] = useState<StageStatus>('pending')
  const props = useMemo(() => ({ prop, step, stepMs, selected }) as never, [prop, step, stepMs, selected])
  return (
    <div className="stage-prop" data-stage={status} data-stage-prop={prop.kind}>
      <StageCanvas load={LOADERS[prop.kind]} props={props} status={status} onStatus={setStatus} onPick={onSelect} turns />
    </div>
  )
}
