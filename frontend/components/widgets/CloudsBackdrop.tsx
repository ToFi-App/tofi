import { useMemo } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { cloudPath } from '@/lib/home/clouds'
import { dayHeights, ridgePath } from '@/lib/home/hills'

/**
 * Where the clouds start, from the top of the scrolling page: under the chart, behind its ranges. The same on Overview
 * and Investments, whose charts sit at one height.
 */
export const CLOUDS_Y = 470
/** How far down the clouds take to become the page. */
const SETTLE = 330
/** The sky holds its top colour this far, so the pinned tabs, solid in it, don't show at rest. */
const FLAT_SKY = 60
/** Sky above the page too, so pulling down to refresh stays on it. */
const OVERHEAD = 1000

/** The one ridge above the clouds: gentle land of no particular month, since the chart is the thing to read here. */
const RIDGE = Array.from({ length: 30 }, (_, i) => 0.5 + 0.32 * Math.sin(i * 0.5 + 2.2) + 0.18 * Math.sin(i * 1.15 + 4.4))

/**
 * Behind Net Worth: the view from the top, after Home's hills and Calendar's midday. All of it is below the chart, and
 * faint, so nothing competes with the line. Its colour follows the line: green up, peach down. Scrolls with the page.
 */
export function CloudsBackdrop({ tint, y = CLOUDS_Y }: { tint: 'up' | 'down'; y?: number }) {
  const { width } = useWindowDimensions()
  const { ridge, clouds, page } = newTabs.clouds[tint]
  const sky = newTabs.tints[tint]
  const height = y + SETTLE

  const { ridgeLine, banks } = useMemo(
    () => ({
      ridgeLine: ridgePath({ heights: dayHeights(RIDGE, 1), width, baseY: y - 14, rise: 42, floorY: height, seed: 9 }),
      banks: [
        cloudPath({ width, y: y + 2, size: 44, floorY: height, seed: 1 }),
        cloudPath({ width, y: y + 42, size: 58, floorY: height, seed: 3 }),
        cloudPath({ width, y: y + 104, size: 76, floorY: height, seed: 5 }),
      ],
    }),
    [width, y, height],
  )

  // The tint is in each gradient's id: SVG keeps the first gradient it met under a name.
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width, height }}>
      <View style={{ position: 'absolute', top: -OVERHEAD, left: 0, right: 0, height: OVERHEAD, backgroundColor: sky[0] }} />
      <Svg key={`${width}x${height}-${tint}`} width={width} height={height}>
        <Defs>
          <LinearGradient id={`clouds-sky-${tint}`} x1="0" y1="0" x2="0" y2={y} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={sky[0]} />
            <Stop offset={FLAT_SKY / y} stopColor={sky[0]} />
            <Stop offset="0.7" stopColor={sky[1]} />
            <Stop offset="1" stopColor={sky[2]} />
          </LinearGradient>
          <LinearGradient id={`clouds-settle-${tint}`} x1="0" y1={y + 40} x2="0" y2={height} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={page} stopOpacity={0} />
            <Stop offset="0.75" stopColor={page} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill={`url(#clouds-sky-${tint})`} />
        <Path d={ridgeLine} fill={ridge} />
        {banks.map((path, i) => (
          <Path key={i} d={path} fill={clouds[i]} />
        ))}
        <Rect x="0" y={y + 40} width={width} height={height - y - 40} fill={`url(#clouds-settle-${tint})`} />
      </Svg>
    </View>
  )
}
