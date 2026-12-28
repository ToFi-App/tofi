import { useMemo, useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { dayHeights, ridgePath } from '@/lib/home/hills'
import type { MonthHills } from '@/hooks/useMonthHills'

/** How much of the sky above the ground the ridges stand in: what a page leaves open over `groundY`. */
export const RIDGE_HEIGHT = 84
/** How far the nearest ridge takes to settle into the flat ground under it. */
const SETTLE = 220
/** Above the page too, so pulling down to refresh stays on the sky. */
const OVERHEAD = 1000

/**
 * Behind Calendar: open sky under the month, down to ridges at its foot and the ground the days' transactions
 * lie on. Home's hills from further along, at golden hour: the nearest is the month in view, day by day, the one behind it the
 * month before. It scrolls with the page, whose own colour carries the ground on.
 */
export function RidgeBackdrop({ month, previous, groundY }: Pick<MonthHills, 'month' | 'previous'> & { groundY: number }) {
  const [width, setWidth] = useState(0)
  const { sky, far, haze, near, ground } = newTabs.ridge
  const height = groundY + SETTLE

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous)
    const draw = (days: number[], baseY: number, rise: number, seed: number) =>
      ridgePath({ heights: dayHeights(days, biggest), width, baseY, rise, floorY: height, seed })
    return { far: draw(previous, groundY - 34, 34, 9), near: draw(month, groundY - 8, 52, 4) }
  }, [month, previous, width, height, groundY])

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ position: 'absolute', top: -OVERHEAD, left: 0, right: 0, height: OVERHEAD, backgroundColor: sky[0] }} />
      {width > 0 && groundY > 0 ? (
        // Keyed on its size: react-native-svg doesn't always redraw when the parent resizes.
        <Svg key={`${width}x${height}`} width={width} height={height}>
          <Defs>
            <LinearGradient id="ridge-sky" x1="0" y1="0" x2="0" y2={groundY - RIDGE_HEIGHT / 2} gradientUnits="userSpaceOnUse">
              {sky.map((color, i) => (
                <Stop key={color} offset={i / (sky.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
            <LinearGradient id="ridge-far" x1="0" y1={groundY - 70} x2="0" y2={groundY} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={far} />
              <Stop offset="1" stopColor={haze} />
            </LinearGradient>
            <LinearGradient id="ridge-near" x1="0" y1={groundY - 50} x2="0" y2={height} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={near} />
              <Stop offset="1" stopColor={ground} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={width} height={height} fill="url(#ridge-sky)" />
          <Path d={ridges.far} fill="url(#ridge-far)" />
          <Path d={ridges.near} fill="url(#ridge-near)" />
        </Svg>
      ) : null}
    </View>
  )
}
