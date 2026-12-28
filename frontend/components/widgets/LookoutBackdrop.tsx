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
 * Where each ridge's summit is against that, farthest first. They start behind the range buttons, just where the
 * chart's fill runs out, and three are in the room over the cards, one hill in front of another.
 */
const SUMMITS = [-72, -46, -4, 62, 146, 246]
/** How far each falls from its summit. Deeper than that room, so its valleys drop behind the cards and it stands as hills. */
const RISE = 74
/** Little enough that they're soft, rounded hills. */
const ROUGHNESS = 9
/** How far under the nearest ridge it takes to become the page. */
const SETTLE = 220
/** Over the page too, so pulling down to refresh shows no edge. */
const OVERHEAD = 1000

/**
 * Behind Net Worth: the lookout, where Home sets out among these hills in the morning and Calendar has got further along
 * by midday. From here they're all in view, a ridge for each of the last months, the oldest farthest off, drawn from
 * what was spent each day as theirs are.
 *
 * They start behind the chart's range buttons, the farthest fading in as the chart's fill fades out, so one runs into the
 * other, and deepen on their way down behind the cards. The light follows the line: day while it's up, golden hour while it's down.
 */
export function LookoutBackdrop({ months, tint, y = LOOKOUT_Y }: { months: number[][]; tint: 'up' | 'down'; y?: number }) {
  const { width } = useWindowDimensions()
  const { ridges: colors, page } = newTabs.lookout[tint]
  // However few months there are, the first ridge is right under the buttons and the last has the nearest colour.
  const skipped = Math.max(0, SUMMITS.length - months.length)
  const last = months.length - 1
  const lastFoot = y + SUMMITS[Math.max(0, last)] + RISE
  const height = lastFoot + SETTLE

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...months.flat())
    return months.map((days, i) =>
      ridgePath({ heights: ridgeInView(dayHeights(days, biggest), i), width, baseY: y + SUMMITS[i] + RISE, rise: RISE, floorY: height, seed: 3 + i * 2, roughness: ROUGHNESS, isSpread: true }),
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
          <LinearGradient id={`lookout-far-${tint}`} x1="0" y1={y + SUMMITS[0]} x2="0" y2={y + SUMMITS[0] + RISE} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colorOf(0)} stopOpacity={0.35} />
            <Stop offset="1" stopColor={colorOf(0)} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={y + SUMMITS[0] + RISE + ROUGHNESS} fill={newTabs.tints[tint][0]} />
        {ridges.map((path, i) => (
          <Path key={i} d={path} fill={i === last ? `url(#lookout-near-${tint})` : i === 0 ? `url(#lookout-far-${tint})` : colorOf(i)} />
        ))}
      </Svg>
    </View>
  )
}
