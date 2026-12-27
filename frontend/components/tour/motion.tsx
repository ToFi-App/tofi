import { useEffect, useState, type ReactNode } from 'react'
import Animated, { FadeInDown, LinearTransition, useReducedMotion } from 'react-native-reanimated'

/**
 * How many of a page's moments have passed since it came on screen, each at its time in
 * milliseconds. Starts over every time the page is swiped to. With reduced motion on, the page
 * simply shows how it ends.
 */
export function useMoments(isPlaying: boolean, times: readonly number[]): number {
  const reduceMotion = useReducedMotion()
  const [passed, setPassed] = useState(0)

  useEffect(() => {
    if (!isPlaying || reduceMotion) return
    setPassed(0)
    const timers = times.map((time, i) => setTimeout(() => setPassed(i + 1), time))
    return () => timers.forEach(clearTimeout)
  }, [isPlaying, reduceMotion, times])

  return reduceMotion ? times.length : passed
}

const COUNT_MS = 600

/** A figure that runs to its new value instead of jumping there. */
export function useCountTo(target: number): number {
  const reduceMotion = useReducedMotion()
  const [value, setValue] = useState(target)

  useEffect(() => {
    if (reduceMotion) return setValue(target)
    let frame = 0
    let from: number | null = null
    let start = 0
    const tick = (now: number) => {
      setValue((current) => {
        if (from === null) {
          from = current
          start = now
        }
        const t = Math.min(1, (now - start) / COUNT_MS)
        return from + (target - from) * (1 - (1 - t) ** 3)
      })
      if (from === null || now - start < COUNT_MS) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, reduceMotion])

  return value
}

/** Something that arrives on the page, easing whatever is under it out of the way. */
export function Arrives({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(350)} layout={LinearTransition.duration(350)}>
      {children}
    </Animated.View>
  )
}
