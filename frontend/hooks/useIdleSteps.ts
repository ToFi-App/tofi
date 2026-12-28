import { startTransition, useEffect, useState } from 'react'
import { whenIdle } from '@/lib/ui/whenIdle'

/**
 * Counts from 0 up to `steps`, one step each time the app is idle, and starts over when `key` changes: for building what
 * isn't on screen yet a piece at a time, without holding up what is.
 */
export function useIdleSteps(key: number, steps: number): number {
  const [reached, setReached] = useState({ key, step: 0 })
  const step = reached.key === key ? reached.step : 0
  useEffect(() => {
    if (step >= steps) return
    return whenIdle(() => startTransition(() => setReached({ key, step: step + 1 })))
  }, [key, step, steps])
  return step
}
