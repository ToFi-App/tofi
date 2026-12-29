import { memo, useMemo, useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { LinearGradient as Fade } from 'expo-linear-gradient'
import Svg, { Defs, LinearGradient, Stop } from 'react-native-svg'
import { GrowingRidge } from '@/components/widgets/GrowingRidge'
import { blendOver, newTabs } from '@/constants/theme'
import { dayHeights, ridgeLine } from '@/lib/home/hills'
import type { MonthHills } from '@/hooks/useMonthHills'
import { useWinterUi } from '@/hooks/useWinterUi'

/** Where the hills stand down the screen: behind the month's lower weeks while the page is at its top. */
const STAND = 0.55
/**
 * The band the hills' outlines stay within, up from where they stand: over the far ones' tallest peak, and under the
 * near ones' lowest dip.
 */
const BAND_TOP = 230
const BAND_FOOT = 60

/**
 * Behind Calendar: Home's hills from further along, at midday. They fill what holds them and stay put while the page
 * scrolls over them, faint through its cards. The nearest is the month in view, day by day, the one behind it the month
 * before; under them the land pales to the page's colour at the bottom.
 *
 * Only the band their outlines move in is an Svg, which is redrawn whole for every frame they grow. The sky over it and
 * the land under it never change, so they're the system's own gradients, and a new month redraws a quarter of the screen.
 */
export const RidgeBackdrop = memo(function RidgeBackdrop({ month, previous }: Pick<MonthHills, 'month' | 'previous'>) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { height: screen } = useWindowDimensions()
  const { sky, far, haze, near, ground } = (useWinterUi() ? newTabs.winter : newTabs).ridge
  const groundY = Math.round(height * STAND)
  const bandY = groundY - BAND_TOP
  const bandHeight = BAND_TOP - BAND_FOOT
  // How far down the near hills' own colour has paled where the band ends and the land carries on.
  const landTop = blendOver(ground, (90 - BAND_FOOT) / Math.max(1, height - groundY + 90), near)

  const ridges = useMemo(() => {
    const biggest = Math.max(0, ...month, ...previous)
    const draw = (days: number[], baseY: number, rise: number, seed: number) =>
      ridgeLine({ heights: dayHeights(days, biggest), width, baseY, rise, seed })
    return { far: draw(previous, BAND_TOP - 142, 64, 9), near: draw(month, BAND_TOP - 88, 90, 4) }
  }, [month, previous, width])

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      // Never more than a screen: the web lets what holds this grow with the page.
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: Math.min(e.nativeEvent.layout.height, screen) })}
    >
      {width > 0 && height > 0 ? (
        <>
          <Fade colors={sky} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: groundY - 130 }} />
          <View style={{ position: 'absolute', top: groundY - 130, left: 0, right: 0, height: 130 - BAND_FOOT, backgroundColor: sky[sky.length - 1] }} />
          <Fade colors={[landTop, ground]} style={{ position: 'absolute', top: groundY - BAND_FOOT, left: 0, right: 0, height: height - groundY + BAND_FOOT }} />
          <View style={{ position: 'absolute', top: bandY, left: 0 }}>
            {/* Keyed on its size: react-native-svg doesn't always redraw when the parent resizes. */}
            <Svg key={`${width}x${height}`} width={width} height={bandHeight}>
              <Defs>
                <LinearGradient id="ridge-far" x1="0" y1={BAND_TOP - 205} x2="0" y2={BAND_TOP - 60} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor={far} />
                  <Stop offset="1" stopColor={haze} />
                </LinearGradient>
                <LinearGradient id="ridge-near" x1="0" y1={BAND_TOP - 90} x2="0" y2={height - bandY} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor={near} />
                  <Stop offset="1" stopColor={ground} />
                </LinearGradient>
              </Defs>
              <GrowingRidge line={ridges.far} width={width} floorY={bandHeight} fill="url(#ridge-far)" />
              <GrowingRidge line={ridges.near} width={width} floorY={bandHeight} fill="url(#ridge-near)" />
            </Svg>
          </View>
        </>
      ) : null}
    </View>
  )
})
