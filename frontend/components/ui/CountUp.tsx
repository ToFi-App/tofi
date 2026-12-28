import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'react-native-reanimated'
import { useIsFocused } from 'expo-router'
import { getSeenBalance, setSeenBalance } from '@/lib/storage/mmkv'
import { countAt } from '@/lib/ui/countAt'

/** Coming back to a screen, the old figure holds this long, so the change is seen from its start. */
const ARRIVAL_MS = 250

interface CountUpProps {
  value: number
  /** Remembers the figure under this name, so one that changed since the last visit counts from what was seen then. */
  seenKey?: string
  /** Goes straight to the value: while a finger is reading a chart, say. */
  isInstant?: boolean
  /** Not on screen though its tab is, as the view beside the one showing: it waits, and counts when it comes on. */
  isHidden?: boolean
  /** Draws the figure on its way. Only this is drawn again as it runs. */
  children: (shown: number) => ReactNode
}

/**
 * A figure that runs to its new value instead of jumping there. One that changes while its screen is away waits, and
 * runs when it's back. With Reduce Motion on it simply changes.
 */
export function CountUp({ value, seenKey, isInstant = false, isHidden = false, children }: CountUpProps) {
  const reduceMotion = useReducedMotion()
  const isOnScreen = useIsFocused() && !isHidden
  const [shown, setShown] = useState(() => (seenKey ? getSeenBalance(seenKey) : undefined) ?? value)
  const current = useRef(shown)
  const wasOnScreen = useRef(false)

  useEffect(() => {
    const hasArrived = isOnScreen && !wasOnScreen.current
    wasOnScreen.current = isOnScreen
    if (!isOnScreen) return
    const show = (next: number) => {
      current.current = next
      setShown(next)
    }
    if (seenKey && !isInstant) setSeenBalance(seenKey, value)
    if (reduceMotion || isInstant || current.current === value) return show(value)

    const from = current.current
    const start = performance.now() + (hasArrived ? ARRIVAL_MS : 0)
    let frame = requestAnimationFrame(function tick(now) {
      const next = countAt(from, value, now - start)
      show(next)
      if (next !== value) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, seenKey, isInstant, isOnScreen, reduceMotion])

  return children(isInstant ? value : shown)
}
