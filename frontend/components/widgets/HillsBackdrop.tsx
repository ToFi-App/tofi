import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { GrowingRidge } from '@/components/widgets/GrowingRidge'
import { newTabs } from '@/constants/theme'
import type { MonthHills } from '@/hooks/useMonthHills'
import { useWinterUi } from '@/hooks/useWinterUi'
import { dayHeights, ridgeLine } from '@/lib/home/hills'

/** As high as any one day stands where the hills are kept low, as a share of their rise: about a dear day that isn't the rent. */
const LOW = 0.42
/** How much further up low hills stand, so the nearest are whole over the sheet and not just their tops. */
const LOW_LIFT = 18
/** How far down the nearest hills' gradient their crest is, about: snow lies unshaded to there. */
const CREST = 0.6
/** How high flat hills are against Home's. */
const FLAT_SCALE = 0.7

interface HillsBackdropProps extends MonthHills {
  /** How much of the bottom is hidden, by the page's sheet. */
  covered: number
  /** Green for income. */
  isIncome?: boolean
  /** Flatter, for a page with less room than Home between its total and its sheet. */
  isFlat?: boolean
  /** Keeps the rent, on the 1st, from standing at the left edge as a cliff over the rest of the month. */
  isLow?: boolean
}

/**
 * Behind Home's month, and the Expenses and Income pages': a sky over three ranges of hills, each a month of
 * spending (or income) from the 1st to its last day. The month in view stands in front, the two before it fade into the mist, all to one scale.
 * They grow from the 1st across, and from one month's shape to the next. In winter they're under snow.
 */
export function HillsBackdrop({ month, previous, earlier, covered, isIncome = false, isFlat = false, isLow = false }: HillsBackdropProps) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const land = useWinterUi() ? newTabs.winter : newTabs
  const { sky } = land.hills
  const { far, middle, near, foot, mist } = isIncome ? { ...land.hills, ...land.incomeHills } : land.hills
  // On the web a gradient's id is the whole document's, and Home is still there under these pages.
  const name = `hills-${isIncome ? 'income' : 'spending'}${isFlat ? '-page' : ''}`

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous, ...earlier)
    const ground = height - covered - (isLow ? LOW_LIFT : 0)
    const scale = isFlat ? FLAT_SCALE : 1
    const draw = (days: number[], up: number, rise: number, seed: number) =>
      ridgeLine({ heights: dayHeights(days, biggest).map((h) => (isLow ? Math.min(h, LOW) : h)), width, baseY: ground - up * scale, rise: rise * scale, seed })
    return [
      { id: 'far', color: far, top: ground - 86 * scale, line: draw(earlier, 38, 48, 7) },
      { id: 'middle', color: middle, top: ground - 64 * scale, line: draw(previous, 20, 44, 3) },
      { id: 'near', color: near, top: ground - 70 * scale, line: draw(month, -4, 74, 5) },
    ]
  }, [month, previous, earlier, width, height, covered, far, middle, near, isLow, isFlat])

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
            <LinearGradient id={`${name}-sky`} x1="0" y1="0" x2="0" y2="1">
              {sky.map((color, i) => (
                <Stop key={color} offset={i / (sky.length - 1)} stopColor={color} />
              ))}
            </LinearGradient>
            {ridges.map(({ id, color, top }) => (
              <LinearGradient key={id} id={`${name}-${id}`} x1="0" y1={top} x2="0" y2={height} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={color} />
                <Stop offset={id === 'near' ? CREST : 0} stopColor={color} />
                {/* The hills behind sink into mist at their feet; the ones in front are solid, shaded there under snow. */}
                <Stop offset="1" stopColor={id === 'near' ? foot : mist} stopOpacity={id === 'near' ? 1 : 0.7} />
              </LinearGradient>
            ))}
          </Defs>
          <Rect x="0" y="0" width={width} height={height} fill={`url(#${name}-sky)`} />
          {ridges.map(({ id, line }) => (
            <GrowingRidge key={id} line={line} width={width} floorY={height} fill={`url(#${name}-${id})`} />
          ))}
        </Svg>
      ) : null}
    </View>
  )
}
