import { useMemo, useState } from 'react'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { GrowingRidge } from '@/components/widgets/GrowingRidge'
import { newTabs } from '@/constants/theme'
import { dayHeights, ridgeLine } from '@/lib/home/hills'
import type { MonthHills } from '@/hooks/useMonthHills'

/** How far the nearest ridge takes to settle into the flat ground under it. */
const SETTLE = 240
/** Above the page too, so pulling down to refresh stays on the sky. */
const OVERHEAD = 1000

/**
 * Behind Calendar: Home's hills from further along, at midday. They stand behind the lower weeks of the month's
 * card, seen through its glass, and run out into the page under it. The nearest is the month in view, day by day, the one behind
 * it the month before. It scrolls with the page, whose own colour carries on from the ground.
 */
export function RidgeBackdrop({ month, previous, groundY }: Pick<MonthHills, 'month' | 'previous'> & { groundY: number }) {
  const [width, setWidth] = useState(0)
  const { sky, far, haze, near, ground } = newTabs.ridge
  const height = groundY + SETTLE

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous)
    const draw = (days: number[], baseY: number, rise: number, seed: number) =>
      ridgeLine({ heights: dayHeights(days, biggest), width, baseY, rise, seed })
    return { far: draw(previous, groundY - 142, 64, 9), near: draw(month, groundY - 88, 90, 4) }
  }, [month, previous, width, height, groundY])

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ position: 'absolute', top: -OVERHEAD, left: 0, right: 0, height: OVERHEAD, backgroundColor: sky[0] }} />
      {width > 0 && groundY > 0 ? (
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
