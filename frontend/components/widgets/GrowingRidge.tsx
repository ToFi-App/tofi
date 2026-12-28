import { useEffect, useRef } from 'react'
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useIsFocused } from 'expo-router'
import { Path } from 'react-native-svg'
import { growing, outline } from '@/lib/home/hills'

const AnimatedPath = Animated.createAnimatedComponent(Path)

const GROW_MS = 1100

interface GrowingRidgeProps {
  /** Where its outline stands (ridgeLine). */
  line: number[]
  width: number
  floorY: number
  fill: string
}

/** One range of hills, rising from the floor when it first shows and moving to a new month's shape after. Waits until its screen is showing. */
export function GrowingRidge({ line, width, floorY, fill }: GrowingRidgeProps) {
  const reduceMotion = useReducedMotion()
  const isFocused = useIsFocused()
  const from = useSharedValue(line.map(() => floorY))
  const to = useSharedValue(line)
  const progress = useSharedValue(0)
  const drawn = useRef<number[] | null>(null)

  useEffect(() => {
    if (!isFocused || drawn.current === line) return
    // From wherever it is, if a new shape comes while it's still growing.
    if (drawn.current) from.value = growing(from.value, drawn.current, progress.value)
    drawn.current = line
    to.value = line
    progress.value = 0
    progress.value = reduceMotion ? 1 : withTiming(1, { duration: GROW_MS, easing: Easing.linear })
  }, [line, isFocused, reduceMotion, from, to, progress])

  const props = useAnimatedProps(() => ({ d: outline(growing(from.value, to.value, progress.value), width, floorY) }))
  return <AnimatedPath animatedProps={props} fill={fill} />
}
