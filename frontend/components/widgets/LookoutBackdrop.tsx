import { useMemo } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { dayHeights, ridgeInView, ridgePath } from '@/lib/home/hills'

/**
 * Just under the chart's range buttons, from the top of the scrolling page. The same on Overview and Investments, whose
 * charts sit at one height.
 */
export const LOOKOUT_Y = 484
/**
 * Where each ridge's foot is against that, farthest first. Three start behind the chart, from its middle down, and three
 * under it, behind the cards.
 */
const FEET = [-112, -62, -6, 62, 142, 246]
/** How high the farthest rises over its foot, and how much more each nearer one does. */
const RISE = 58
const NEARER = 7
/** How far under the nearest ridge it takes to become the page. */
const SETTLE = 220
/** Over the page too, so pulling down to refresh shows no edge. */
const OVERHEAD = 1000

/**
 * Behind Net Worth: the lookout, where Home sets out among these hills in the morning and Calendar has got further along
 * by midday. From here they're all in view, a ridge for each of the last months, the oldest farthest off, drawn from
 * what was spent each day as theirs are.
 *
 * The farthest are behind the chart and all but lost in haze, as far hills are: a shade off the page, so its line and
 * fill are still the only colour there. They take theirs on as they come down past it to the cards. The light follows
 * the line: day while it's up, golden hour while it's down.
 */
export function LookoutBackdrop({ months, tint, y = LOOKOUT_Y }: { months: number[][]; tint: 'up' | 'down'; y?: number }) {
  const { width } = useWindowDimensions()
  const { ridges: colors, page } = newTabs.lookout[tint]
  // The nearest ridges have the nearest feet and colours, however few months there are.
  const skipped = Math.max(0, FEET.length - months.length)
  const height = y + FEET[FEET.length - 1] + SETTLE

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...months.flat())
    return months.map((days, i) =>
      ridgePath({ heights: ridgeInView(dayHeights(days, biggest), i), width, baseY: y + FEET[skipped + i], rise: RISE + NEARER * (skipped + i), floorY: height, seed: 3 + i * 2 }),
    )
  }, [months, width, y, height, skipped])
  const colorOf = (i: number) => colors[skipped + i]
  const last = months.length - 1
  const lastFoot = y + FEET[FEET.length - 1]

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width, height }}>
      <View style={{ position: 'absolute', top: -OVERHEAD, left: 0, right: 0, height: OVERHEAD, backgroundColor: newTabs.tints[tint][0] }} />
      {/* The light is in the key and the gradient's id: SVG keeps the first gradient it met under a name. */}
      <Svg key={`${width}x${height}-${tint}`} width={width} height={height}>
        <Defs>
          <LinearGradient id={`lookout-near-${tint}`} x1="0" y1={lastFoot - 30} x2="0" y2={height} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colorOf(last)} />
            <Stop offset="1" stopColor={page} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={y + FEET[skipped] + 24} fill={newTabs.tints[tint][0]} />
        {ridges.map((path, i) => (
          <Path key={i} d={path} fill={i === last ? `url(#lookout-near-${tint})` : colorOf(i)} />
        ))}
      </Svg>
    </View>
  )
}
