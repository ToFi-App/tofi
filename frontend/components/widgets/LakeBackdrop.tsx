import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { newTabs } from '@/constants/theme'
import { dayHeights, ridgePath } from '@/lib/home/hills'
import { waterBands, waterColor } from '@/lib/home/lake'
import type { MonthHills } from '@/hooks/useMonthHills'

/** How far under the status bar the far shore is: behind the header's buttons, just above the month. */
const SHORE = 58
/** How high the hills stand with no status bar over them; what there is, they mostly rise into. */
const RISE = 26
const INTO_STATUS_BAR = 0.62
/** How far down the page the water runs before it's the page itself. */
const REACH = 560
/** A reflection is shorter than what it reflects. */
const REFLECTED = 0.6

/**
 * Behind Calendar: down from Home's hills to the lake below them. The same hills stand small on the far shore, the
 * month in view in front, over their reflection, and the water comes down the page in bands behind the cards. It
 * stays put while they scroll. Laid from the top of the screen, under the status bar.
 */
export function LakeBackdrop({ month, previous }: Pick<MonthHills, 'month' | 'previous'>) {
  const { top } = useSafeAreaInsets()
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { sky, far, near, water, crest } = newTabs.lake
  const shore = top + SHORE
  const rise = RISE + top * INTO_STATUS_BAR

  const { ridges, bands } = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous)
    const draw = (days: number[], baseY: number, rise: number, seed: number) =>
      ridgePath({ heights: dayHeights(days, biggest), width, baseY, rise, floorY: shore, seed })
    return {
      ridges: [
        { id: 'far', color: far, path: draw(previous, shore - 16 - top * 0.2, rise * 0.7, 3) },
        { id: 'near', color: near, path: draw(month, shore - 6, rise, 5) },
      ],
      bands: waterBands(width, shore, shore + REACH),
    }
  }, [month, previous, width, shore, rise, far, near])

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: -top, left: 0, right: 0, bottom: 0, backgroundColor: newTabs.sheet }}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      {width > 0 && height > 0 ? (
        // Keyed on its size: react-native-svg doesn't always redraw when the parent resizes.
        <Svg key={`${width}x${height}`} width={width} height={height}>
          <Defs>
            <LinearGradient id="lake-sky" x1="0" y1={top} x2="0" y2={shore} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={sky[0]} />
              <Stop offset="1" stopColor={sky[1]} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={width} height={shore + 1} fill="url(#lake-sky)" />
          {ridges.map(({ id, color, path }) => (
            <Path key={id} d={path} fill={color} />
          ))}
          {bands.map(({ path, crest: edge, nearness }, i) => (
            <G key={i}>
              <Path d={path} fill={waterColor(water, newTabs.sheet, nearness)} />
              {/* A light edge on each ripple, going as the water does. */}
              {i > 0 ? <Path d={edge} fill="none" stroke={crest} strokeOpacity={0.55 * (1 - nearness)} strokeWidth={1.5} /> : null}
              {/* The hills turned over in the first of the water; the ripples nearer to us lie over it. */}
              {i === 0
                ? ridges.map(({ id, color, path: ridge }) => (
                    <G key={id} transform={`translate(0 ${shore * (1 + REFLECTED)}) scale(1 ${-REFLECTED})`} opacity={0.45}>
                      <Path d={ridge} fill={color} />
                    </G>
                  ))
                : null}
            </G>
          ))}
        </Svg>
      ) : null}
    </View>
  )
}
