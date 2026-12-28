import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useWindowDimensions } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'
import { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import type { YearMonth } from '@/lib/transactions/filterByMonth'
import { monthAt, monthIndex, placeMonth, type MonthPlace } from '@/lib/transactions/monthPages'
import { monthSwipeStep } from '@/lib/ui/monthSwipe'
import { haptics } from '@/lib/ui/haptics'

/** Sideways travel before the page claims the drag: SwipeViews' figure, so a swipe feels the same. */
const CLAIM_X = 24
/** Vertical travel that gives the touch to the page's scroll instead. */
const YIELD_Y = 14
/** Settles without overshooting, carrying on from the finger's speed. */
const SPRING = { damping: 28, stiffness: 240, overshootClamping: true }

/**
 * The Calendar page swiped left for the next month and right for the one before. Returns the pan, for a GestureDetector
 * around the whole page; the style for the row of months, which follows the finger; and the place in that row of the
 * month on screen, to lay its page and the ones beside it out by.
 *
 * The months stand side by side, already built (MonthCalendar), so a swipe only moves them: the next one comes in
 * against the last, with nothing to wait for between. The month itself changes once the row has come to rest, which
 * keeps the work that brings away from the motion. The row never moves back to its start; its pages are laid out
 * further along instead, so there is no moment where the two could disagree and flash.
 *
 * Only a clearly sideways drag counts: a vertical one is the page's scroll, and a tap is a day's or
 * a row's. The months have no ends, so there's no rubber band — the picker is still the way to jump
 * far.
 */
export function useMonthSwipe(month: YearMonth, onMonthChange: (month: YearMonth) => void) {
  const { width } = useWindowDimensions()
  const index = monthIndex(month)
  const [lastPlace, setPlace] = useState<MonthPlace>({ index, slot: 0, from: null })
  // The month a swipe has turned to, until it's drawn: it goes beside the last, and any other in its place.
  const swipedTo = useRef<number | null>(null)
  let place = lastPlace
  if (place.index !== index) {
    place = placeMonth(place, index, swipedTo.current === index)
    setPlace(place)
  }
  const { slot } = place

  const offset = useSharedValue(0)
  const startOffset = useSharedValue(0)
  /** The place the row is at, or on its way to. */
  const target = useSharedValue(0)

  const latest = useRef({ index, slot, onMonthChange })
  useLayoutEffect(() => {
    latest.current = { index, slot, onMonthChange }
  }, [index, slot, onMonthChange])

  // A month picked, or a screen of another width: the row goes straight to the month's place. After a swipe it's there.
  useLayoutEffect(() => {
    const isSwiped = swipedTo.current === index
    swipedTo.current = null
    if (isSwiped) return
    target.value = slot
    offset.value = -slot * width
  }, [index, slot, width, target, offset])

  const settle = useCallback((at: number) => {
    const { index: shown, slot: shownAt, onMonthChange: change } = latest.current
    if (at === shownAt) return
    const next = shown + at - shownAt
    swipedTo.current = next
    latest.current = { index: next, slot: at, onMonthChange: change }
    change(monthAt(next))
  }, [])
  const tick = useCallback(() => haptics.select(), [])

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .maxPointers(1)
        .activeOffsetX([-CLAIM_X, CLAIM_X])
        .failOffsetY([-YIELD_Y, YIELD_Y])
        .onStart(() => {
          startOffset.value = offset.value
          // Caught while still gliding: that month is turned to now, so the one after it can be got ready.
          runOnJS(settle)(target.value)
        })
        .onUpdate((e) => {
          // No further than the months beside it, which is all there is to show.
          const rest = -target.value * width
          offset.value = Math.min(rest + width, Math.max(rest - width, startOffset.value + e.translationX))
        })
        .onEnd((e) => {
          const step = monthSwipeStep({ translationX: e.translationX, velocityX: e.velocityX, width })
          if (step !== 0) runOnJS(tick)()
          const to = target.value + step
          target.value = to
          offset.value = withSpring(-to * width, { ...SPRING, velocity: e.velocityX }, (finished) => {
            if (finished) runOnJS(settle)(to)
          })
        }),
    [width, offset, startOffset, target, settle, tick],
  )

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }))

  return { gesture, rowStyle, place, width }
}
