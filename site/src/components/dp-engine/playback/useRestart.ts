import { useEffect, useRef } from 'react'
import type { StepPlayer } from './types.ts'

/** 輸入換了：停下並回到第一步。track 是每次換輸入就換新的那個物件。 */
export function useRestart({ reset }: StepPlayer, track: unknown): void {
  const seen = useRef(track)
  useEffect(() => {
    if (seen.current === track) return
    seen.current = track
    queueMicrotask(reset)
  }, [track, reset])
}
