import { useMemo } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { cloudPath } from '@/lib/home/clouds'
import { dayHeights, ridgePath } from '@/lib/home/hills'

/**
 * Where the land starts, from the top of the scrolling page: just clear of the chart's range buttons. The same on
 * Overview and Investments, whose charts sit at one height.
 */
export const SUMMIT_Y = 484
/** How far down it takes to thin out into the page. */
const SETTLE = 340

/** Gentle land of no particular month: Home's and Calendar's hills are drawn from spending, which isn't what's read here. */
const land = (pace: number, from: number) => Array.from({ length: 30 }, (_, i) => 0.5 + 0.34 * Math.sin(i * pace + from) + 0.16 * Math.sin(i * pace * 2.3 + from * 2))
/** Left open under the chart's range buttons, for the hills and the cloud's tops to stand in. */
export const SUMMIT_ROOM = 80

const FAR = { days: land(0.42, 1), baseY: 44, rise: 34, seed: 9 }
const NEAR = { days: land(0.34, 3.9), baseY: 74, rise: 46, seed: 4 }

/** Each bank of cloud, back to front: how far down the gaps between its heaps are, and its largest puff. */
const BANKS = [
  { down: 86, size: 17, seed: 4.2 },
  { down: 106, size: 24, seed: 2.6 },
]
/** How far a heap's top is over its gaps, in its largest puff. */
const HEAP_TOP = 2.1
/** How far down from its tops a bank takes to go from its lit top to its own colour. */
const LIT = 44

/**
 * Behind Net Worth, from under its chart down: the other tabs' hills seen from up high, with cloud gathered at their
 * feet. The chart keeps the page's own tint to itself (PageTint), and the light follows its line: Calendar's midday
 * while it's up, golden hour while it's down. It all thins out to nothing, so the tint carries on down the page.
 */
export function SummitBackdrop({ tint, y = SUMMIT_Y }: { tint: 'up' | 'down'; y?: number }) {
  const { width } = useWindowDimensions()
  const { far, haze, near, clouds } = newTabs.summit[tint]
  const { farPath, nearPath, banks } = useMemo(() => {
    const ridge = ({ days, baseY, rise, seed }: typeof FAR) => ridgePath({ heights: dayHeights(days, 1), width, baseY, rise, floorY: SETTLE, seed })
    return {
      farPath: ridge(FAR),
      nearPath: ridge(NEAR),
      banks: BANKS.map(({ down, size, seed }) => ({ top: down - size * HEAP_TOP, path: cloudPath({ width, y: down, size, floorY: SETTLE, seed }) })),
    }
  }, [width])

  // The tint is in each gradient's id: SVG keeps the first gradient it met under a name.
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: y, left: 0, width, height: SETTLE }}>
      <Svg key={`${width}-${tint}`} width={width} height={SETTLE}>
        <Defs>
          <LinearGradient id={`summit-far-${tint}`} x1="0" y1="0" x2="0" y2="180" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={far} stopOpacity={1} />
            <Stop offset="0.45" stopColor={haze} stopOpacity={1} />
            <Stop offset="1" stopColor={haze} stopOpacity={0} />
          </LinearGradient>
          {/* Gone by the time the clouds over it are, so the hill never shows again under them. */}
          <LinearGradient id={`summit-near-${tint}`} x1="0" y1="20" x2="0" y2="180" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={near} stopOpacity={1} />
            <Stop offset="0.5" stopColor={near} stopOpacity={1} />
            <Stop offset="1" stopColor={near} stopOpacity={0} />
          </LinearGradient>
          {banks.map(({ top }, i) => (
            <LinearGradient key={i} id={`summit-cloud-${tint}-${i}`} x1="0" y1={top} x2="0" y2={SETTLE} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={clouds[i].top} stopOpacity={1} />
              <Stop offset={LIT / (SETTLE - top)} stopColor={clouds[i].body} stopOpacity={1} />
              <Stop offset="0.5" stopColor={clouds[i].body} stopOpacity={1} />
              <Stop offset="1" stopColor={clouds[i].body} stopOpacity={0} />
            </LinearGradient>
          ))}
        </Defs>
        <Path d={farPath} fill={`url(#summit-far-${tint})`} />
        <Path d={nearPath} fill={`url(#summit-near-${tint})`} />
        {banks.map(({ path }, i) => (
          <Path key={i} d={path} fill={`url(#summit-cloud-${tint}-${i})`} />
        ))}
      </Svg>
    </View>
  )
}
