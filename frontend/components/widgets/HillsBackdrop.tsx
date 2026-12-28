import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated'
import { useIsFocused } from 'expo-router'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import type { MonthHills } from '@/hooks/useMonthHills'
import { dayHeights, growing, outline, ridgeLine } from '@/lib/home/hills'

/** As high as any one day stands where the hills are kept low, as a share of their rise: about a dear day that isn't the rent. */
const LOW = 0.42
/** How much further up low hills stand, so the nearest are whole over the sheet and not just their tops. */
const LOW_LIFT = 18
/** How high flat hills are against Home's. */
const FLAT_SCALE = 0.7

interface HillsBackdropProps extends MonthHills {
  /** How much of the bottom is hidden, by the page's sheet. */
  covered: number
  /** Green for income. */
  isIncome?: boolean
  /** Flatter, for a page with less room than Home between its total and its sheet. */
  isFlat?: boolean
  /** Keeps the rent, on the 1st, from standing at the left edge as a cliff over the rest of the month. */
  isLow?: boolean
}

/**
 * Behind Home's month, and the Expenses and Income pages': a sky over three ranges of hills, each a month of
 * spending (or income) from the 1st to its last day. The month in view stands in front, the two before it fade into the mist, all to one scale.
 * They grow from the 1st across, and from one month's shape to the next.
 */
export function HillsBackdrop({ month, previous, earlier, covered, isIncome = false, isFlat = false, isLow = false }: HillsBackdropProps) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { sky, mist } = newTabs.hills
  const { far, middle, near } = isIncome ? newTabs.incomeHills : newTabs.hills
  // On the web a gradient's id is the whole document's, and Home is still there under these pages.
  const name = `hills-${isIncome ? 'income' : 'spending'}${isFlat ? '-page' : ''}`

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous, ...earlier)
    const ground = height - covered - (isLow ? LOW_LIFT : 0)
    const scale = isFlat ? FLAT_SCALE : 1
    const draw = (days: number[], up: number, rise: number, seed: number) =>
      ridgeLine({ heights: dayHeights(days, biggest).map((h) => (isLow ? Math.min(h, LOW) : h)), width, baseY: ground - up * scale, rise: rise * scale, seed })
    return [
      { id: 'far', color: far, top: ground - 86 * scale, line: draw(earlier, 38, 48, 7) },
      { id: 'middle', color: middle, top: ground - 64 * scale, line: draw(previous, 20, 44, 3) },
      { id: 'near', color: near, top: ground - 70 * scale, line: draw(month, -4, 74, 5) },
    ]
  }, [month, previous, earlier, width, height, covered, far, middle, near, isLow, isFlat])

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {width > 0 && height > 0 ? (
        // Keyed on its size: react-native-svg doesn't always redraw when the parent resizes.
        <Svg key={`${width}x${height}`} width={width} height={height}>
          <Defs>
            <LinearGradient id={`${name}-sky`} x1="0" y1="0" x2="0" y2="1">
              {sky.map((color, i) => (
                <Stop key={color} offset={i / (sky.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
            {ridges.map(({ id, color, top }) => (
              <LinearGradient key={id} id={`${name}-${id}`} x1="0" y1={top} x2="0" y2={height} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={color} />
                {/* The hills behind sink into mist at their feet; the ones in front are solid. */}
                <Stop offset="1" stopColor={id === 'near' ? color : mist} stopOpacity={id === 'near' ? 1 : 0.7} />
              </LinearGradient>
            ))}
          </Defs>
          <Rect x="0" y="0" width={width} height={height} fill={`url(#${name}-sky)`} />
          {ridges.map(({ id, line }) => (
            <GrowingRidge key={id} line={line} width={width} floorY={height} fill={`url(#${name}-${id})`} />
          ))}
        </Svg>
      ) : null}
    </View>
  )
}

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
function GrowingRidge({ line, width, floorY, fill }: GrowingRidgeProps) {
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
