import { useMemo } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { pinesPath, rangePaths, type Summit } from '@/lib/home/peaks'

/** The scene's height, from the bottom of the screen: its highest summit stays under the chart. */
const HEIGHT = 380
/** Left open at the end of the page, for the range to stand clear of the last card. */
export const ALPINE_ROOM = 150

/** The highest summits are near the edges, where the cards leave them showing. */
const FAR: readonly Summit[] = [[-0.02, 0.7], [0.26, 0.56], [0.58, 0.72], [0.98, 0.86]]
const NEAR: readonly Summit[] = [[0.12, 0.5], [0.45, 0.42], [0.8, 0.54], [1.14, 0.4]]
/** Each row of pines, back to front: how tall they are, and how far up the screen they stand, clear of the tab bar. */
const BACK_PINES = { tallest: 34, ground: 98 }
const FRONT_PINES = { tallest: 46, ground: 74 }

/**
 * Behind Net Worth, at the bottom of the screen under everything on the page: a range of sharp peaks over a line of
 * pines, further up than Home's and Calendar's hills. It stays put while the page scrolls over it, showing beside the
 * cards and then below the last of them. The light follows the chart's line, as the page's tint does (PageTint):
 * midday while it's up, golden hour while it's down.
 */
export function AlpineBackdrop({ tint }: { tint: 'up' | 'down' }) {
  const { width } = useWindowDimensions()
  const { far, farShade, haze, near, nearShade, pines } = newTabs.alpine[tint]
  const paths = useMemo(
    () => ({
      far: rangePaths({ summits: FAR, pass: 0.66, width, height: HEIGHT, seed: 3 }),
      near: rangePaths({ summits: NEAR, pass: 0.7, width, height: HEIGHT, seed: 8 }),
      backPines: pinesPath({ width, height: HEIGHT, ...BACK_PINES, seed: 6 }),
      pines: pinesPath({ width, height: HEIGHT, ...FRONT_PINES, seed: 2 }),
    }),
    [width],
  )

  // The tint is in each gradient's id: SVG keeps the first gradient it met under a name.
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width, height: HEIGHT }}>
      <Svg key={`${width}-${tint}`} width={width} height={HEIGHT}>
        <Defs>
          <LinearGradient id={`alpine-far-${tint}`} x1="0" y1={HEIGHT * 0.12} x2="0" y2={HEIGHT * 0.75} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={far} />
            <Stop offset="1" stopColor={haze} />
          </LinearGradient>
          <LinearGradient id={`alpine-near-${tint}`} x1="0" y1={HEIGHT * 0.45} x2="0" y2={HEIGHT} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={near} />
            <Stop offset="1" stopColor={haze} />
          </LinearGradient>
        </Defs>
        <Path d={paths.far.outline} fill={`url(#alpine-far-${tint})`} />
        <Path d={paths.far.shade} fill={farShade} />
        <Path d={paths.near.outline} fill={`url(#alpine-near-${tint})`} />
        <Path d={paths.near.shade} fill={nearShade} />
        <Path d={paths.backPines} fill={pines.back} />
        <Path d={paths.pines} fill={pines.front} />
      </Svg>
    </View>
  )
}
