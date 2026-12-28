import { useMemo, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { GrowingRidge } from '@/components/widgets/GrowingRidge'
import { newTabs } from '@/constants/theme'
import { dayHeights, ridgeLine } from '@/lib/home/hills'
import type { MonthHills } from '@/hooks/useMonthHills'

/** Where the hills stand down the screen: behind the month's lower weeks while the page is at its top. */
const STAND = 0.55

/**
 * Behind Calendar: Home's hills from further along, at midday. They fill what holds them and stay put while the page
 * scrolls over them, faint through its cards. The nearest is the month in view, day by day, the one behind it the month
 * before; under them the land pales to the page's colour at the bottom.
 */
export function RidgeBackdrop({ month, previous }: Pick<MonthHills, 'month' | 'previous'>) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { height: screen } = useWindowDimensions()
  const { sky, far, haze, near, ground } = newTabs.ridge
  const groundY = Math.round(height * STAND)

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous)
    const draw = (days: number[], baseY: number, rise: number, seed: number) =>
      ridgeLine({ heights: dayHeights(days, biggest), width, baseY, rise, seed })
    return { far: draw(previous, groundY - 142, 64, 9), near: draw(month, groundY - 88, 90, 4) }
  }, [month, previous, width, groundY])

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      // Never more than a screen: the web lets what holds this grow with the page.
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: Math.min(e.nativeEvent.layout.height, screen) })}
    >
      {width > 0 && height > 0 ? (
        // Keyed on its size: react-native-svg doesn't always redraw when the parent resizes.
        <Svg key={`${width}x${height}`} width={width} height={height}>
          <Defs>
            <LinearGradient id="ridge-sky" x1="0" y1="0" x2="0" y2={groundY - 130} gradientUnits="userSpaceOnUse">
              {sky.map((color, i) => (
                <Stop key={color} offset={i / (sky.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
            <LinearGradient id="ridge-far" x1="0" y1={groundY - 205} x2="0" y2={groundY - 60} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={far} />
              <Stop offset="1" stopColor={haze} />
            </LinearGradient>
            <LinearGradient id="ridge-near" x1="0" y1={groundY - 90} x2="0" y2={height} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={near} />
              <Stop offset="1" stopColor={ground} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={width} height={height} fill="url(#ridge-sky)" />
          <GrowingRidge line={ridges.far} width={width} floorY={height} fill="url(#ridge-far)" />
          <GrowingRidge line={ridges.near} width={width} floorY={height} fill="url(#ridge-near)" />
        </Svg>
      ) : null}
    </View>
  )
}
