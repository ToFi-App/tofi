import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { dayHeights, fullHeightDay, ridgePath } from '@/lib/home/hills'

interface HillsBackdropProps {
  /** Spending on each day of the month in view, and of the two before it. */
  month: number[]
  previous: number[]
  earlier: number[]
  /** How much of the bottom is hidden, by Home's sheet. */
  covered: number
}

/**
 * Behind Home's month: a sky over three ranges of hills, each a month of spending from the 1st to its last
 * day. The month in view stands in front, the two before it fade into the mist, all to one scale.
 */
export function HillsBackdrop({ month, previous, earlier, covered }: HillsBackdropProps) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { sky, far, middle, near, mist } = newTabs.hills

  const ridges = useMemo(() => {
    const fullHeight = fullHeightDay([month, previous, earlier])
    const ground = height - covered
    const draw = (days: number[], baseY: number, rise: number, seed: number) =>
      ridgePath({ heights: dayHeights(days, fullHeight), width, baseY, rise, floorY: height, seed })
    return [
      { id: 'far', color: far, top: ground - 86, path: draw(earlier, ground - 38, 48, 7) },
      { id: 'middle', color: middle, top: ground - 64, path: draw(previous, ground - 20, 44, 3) },
      { id: 'near', color: near, top: ground - 70, path: draw(month, ground + 4, 74, 5) },
    ]
  }, [month, previous, earlier, width, height, covered, far, middle, near])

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
            <LinearGradient id="hills-sky" x1="0" y1="0" x2="0" y2="1">
              {sky.map((color, i) => (
                <Stop key={color} offset={i / (sky.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
            {ridges.map(({ id, color, top }) => (
              <LinearGradient key={id} id={`hills-${id}`} x1="0" y1={top} x2="0" y2={height} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={color} />
                {/* The hills behind sink into mist at their feet; the ones in front are solid. */}
                <Stop offset="1" stopColor={id === 'near' ? color : mist} stopOpacity={id === 'near' ? 1 : 0.7} />
              </LinearGradient>
            ))}
          </Defs>
          <Rect x="0" y="0" width={width} height={height} fill="url(#hills-sky)" />
          {ridges.map(({ id, path }) => (
            <Path key={id} d={path} fill={`url(#hills-${id})`} />
          ))}
        </Svg>
      ) : null}
    </View>
  )
}
