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
/** Where each ridge's foot is against that, farthest first. */
const FEET = [15, 50, 100, 160, 236, 328]
/**
 * How high the farthest rises over its foot, and how much more each nearer one does. The farthest is low enough to keep
 * its whole outline in the gap between the range buttons and the cards, and none reaches up to the chart.
 */
const RISE = 20
const NEARER = 10
/** How far under the nearest ridge it takes to become the page. */
const SETTLE = 220
/** Over the page too, so pulling down to refresh shows no edge. */
const OVERHEAD = 1000

/**
 * Behind Net Worth: the lookout, where Home sets out among these hills in the morning and Calendar has got further along
 * by midday. From here they're all in view, a ridge for each of the last months, the oldest farthest off, drawn from
 * what was spent each day as theirs are.
 *
 * They start under the chart's range buttons, so its line and fill are the only colour on that half of the page, and
 * deepen on their way down behind the cards. The light follows the line: day while it's up, golden hour while it's down.
 */
export function LookoutBackdrop({ months, tint, y = LOOKOUT_Y }: { months: number[][]; tint: 'up' | 'down'; y?: number }) {
  const { width } = useWindowDimensions()
  const { ridges: colors, page } = newTabs.lookout[tint]
  // However few months there are, the first ridge is right under the buttons and the last has the nearest colour.
  const skipped = Math.max(0, FEET.length - months.length)
  const last = months.length - 1
  const lastFoot = y + FEET[Math.max(0, last)]
  const height = lastFoot + SETTLE

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...months.flat())
    return months.map((days, i) =>
      ridgePath({ heights: ridgeInView(dayHeights(days, biggest), i), width, baseY: y + FEET[i], rise: RISE + NEARER * i, floorY: height, seed: 3 + i * 2 }),
    )
  }, [months, width, y, height])
  const colorOf = (i: number) => colors[skipped + i]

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
        <Rect x="0" y="0" width={width} height={y + FEET[0] + 24} fill={newTabs.tints[tint][0]} />
        {ridges.map((path, i) => (
          <Path key={i} d={path} fill={i === last ? `url(#lookout-near-${tint})` : colorOf(i)} />
        ))}
      </Svg>
    </View>
  )
}
