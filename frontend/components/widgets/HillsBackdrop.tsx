import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import type { MonthHills } from '@/hooks/useMonthHills'
import { dayHeights, ridgePath } from '@/lib/home/hills'

/** As high as any one day stands where the hills are kept low, as a share of their rise: about a dear day that isn't the rent. */
const LOW = 0.42
/** How much further up low hills stand, so the nearest are whole over the sheet and not just their tops. */
const LOW_LIFT = 18
/** How high the ground in front stands over what covers its foot. More than its own dips, so there's always land there. */
const FOREGROUND = 8.5
/** How far its rises and dips go: ridgePath's roughness for this rise, with nothing spent. */
const FOREGROUND_RISE = 22
/** How much flatter a page's hills are, over its card, than Home's: there's less room between it and the total. */
const PAGE_SCALE = 0.7

interface HillsBackdropProps extends MonthHills {
  /** How much of the bottom is hidden, by Home's sheet or a page's first card. */
  covered: number
  /** Green for income. */
  isIncome?: boolean
  /** Fades out over the covered part into the page's own colour, where a card leaves its sides showing. */
  isSettling?: boolean
  /** Keeps the rent, on the 1st, from standing at the left edge as a cliff over the rest of the month. */
  isLow?: boolean
  /** Low ground in front, along the sheet's edge, with the nearest range sinking into mist behind it. */
  hasForeground?: boolean
}

/**
 * Behind Home's month, and the Expenses and Income pages': a sky over three ranges of hills, each a month of
 * spending (or income) from the 1st to its last day. The month in view stands in front, the two before it fade into the mist, all to one scale.
 */
export function HillsBackdrop({ month, previous, earlier, covered, isIncome = false, isSettling = false, isLow = false, hasForeground = false }: HillsBackdropProps) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { sky, mist, foot, ground: groundColor } = newTabs.hills
  const { far, middle, near } = isIncome ? newTabs.incomeHills : newTabs.hills
  // On the web a gradient's id is the whole document's, and Home is still there under these pages.
  const name = `hills-${isIncome ? 'income' : 'spending'}${isSettling ? '-page' : ''}`

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous, ...earlier)
    const ground = height - covered - (isLow ? LOW_LIFT : 0)
    const scale = isSettling ? PAGE_SCALE : 1
    const draw = (days: number[], up: number, rise: number, seed: number) =>
      ridgePath({ heights: dayHeights(days, biggest).map((h) => (isLow ? Math.min(h, LOW) : h)), width, baseY: ground - up * scale, rise: rise * scale, floorY: height, seed })
    return [
      { id: 'far', color: far, top: ground - 86 * scale, path: draw(earlier, 38, 48, 7) },
      { id: 'middle', color: middle, top: ground - 64 * scale, path: draw(previous, 20, 44, 3) },
      { id: 'near', color: near, top: ground - 70 * scale, path: draw(month, -4, 74, 5) },
    ]
  }, [month, previous, earlier, width, height, covered, far, middle, near, isLow, isSettling])

  const edge = height - covered
  const foreground = useMemo(
    () => (hasForeground ? ridgePath({ heights: [0, 0], width, baseY: edge - FOREGROUND, rise: FOREGROUND_RISE, floorY: height, seed: 11 }) : null),
    [hasForeground, width, edge, height],
  )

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
            <LinearGradient id={`${name}-foot`} x1="0" y1={edge - 62} x2="0" y2={edge - 6} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={near} />
              <Stop offset="1" stopColor={foot} />
            </LinearGradient>
            <LinearGradient id={`${name}-settle`} x1="0" y1={height - covered} x2="0" y2={height} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={newTabs.sheet} stopOpacity={0} />
              <Stop offset="1" stopColor={newTabs.sheet} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={width} height={height} fill={`url(#${name}-sky)`} />
          {ridges.map(({ id, path }) => (
            <Path key={id} d={path} fill={`url(#${name}-${id === 'near' && foreground ? 'foot' : id})`} />
          ))}
          {foreground ? <Path d={foreground} fill={groundColor} /> : null}
          {isSettling ? <Rect x="0" y={height - covered} width={width} height={covered} fill={`url(#${name}-settle)`} /> : null}
        </Svg>
      ) : null}
    </View>
  )
}
