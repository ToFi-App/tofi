import { useLayoutEffect, useRef } from 'react'
import { useWindowDimensions } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'
import {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'
import { monthSwipeStep } from '@/lib/ui/monthSwipe'
import { haptics } from '@/lib/ui/haptics'

/** Sideways travel before the page claims the drag: SwipeViews' figure, so a swipe feels the same. */
const CLAIM_X = 24
/** Vertical travel that gives the touch to the page's scroll instead. */
const YIELD_Y = 14
/** How fast the outgoing month leaves; the incoming one springs in after it. */
const EXIT_MS = 160
/** Settles without overshooting, carrying on from the finger's speed. */
const SPRING = { damping: 28, stiffness: 240, overshootClamping: true }
/** How far the month fades by the time it's a full screen away. */
const FADE = 0.6

/**
 * The Calendar page swiped left for the next month and right for the one before, as a page turns.
 * Returns the pan, for a GestureDetector around the whole page, and the style for what slides: the
 * month follows the finger; let go far enough (or flick) and it slides off, the month changes, and
 * the new month slides in from the other side. Short of that it springs back.
 *
 * Only a clearly sideways drag counts: a vertical one is the page's scroll, and a tap is a day's or
 * a row's. The months have no ends, so there's no rubber band — the picker is still the way to jump
 * far.
 */
export function useMonthSwipe(month: YearMonth, onMonthChange: (month: YearMonth) => void) {
  const { width } = useWindowDimensions()
  const offset = useSharedValue(0)
  const startOffset = useSharedValue(0)
  // The side the next month should enter from, set by a swipe and spent once that month renders.
  const enteringFrom = useRef<1 | -1 | null>(null)

  // After the new month commits, before it paints: start it a screen away on the far side (the old
  // month left by the near one) and spring it in. A month changed any other way just appears.
  useLayoutEffect(() => {
    const side = enteringFrom.current
    if (side == null) return
    enteringFrom.current = null
    offset.value = side * width
    offset.value = withSpring(0, SPRING)
  }, [month, width, offset])

  function turn(step: 1 | -1) {
    haptics.select()
    enteringFrom.current = step
    onMonthChange(shiftMonth(month, step))
  }

  const gesture = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetX([-CLAIM_X, CLAIM_X])
    .failOffsetY([-YIELD_Y, YIELD_Y])
    .onStart(() => {
      startOffset.value = offset.value
    })
    .onUpdate((e) => {
      offset.value = startOffset.value + e.translationX
    })
    .onEnd((e) => {
      const step = monthSwipeStep({ translationX: e.translationX, velocityX: e.velocityX, width })
      if (step === 0) {
        offset.value = withSpring(0, { ...SPRING, velocity: e.velocityX })
        return
      }
      offset.value = withTiming(-step * width, { duration: EXIT_MS, easing: Easing.out(Easing.quad) }, (finished) => {
        if (finished) runOnJS(turn)(step)
      })
    })

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
    opacity: 1 - Math.min(1, Math.abs(offset.value) / width) * FADE,
  }))

  return { gesture, slideStyle }
}
