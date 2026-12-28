import { View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { newTabs } from '@/constants/theme'

/**
 * Where the chart's fill runs out, from the top of the scrolling page. The same on Overview and Investments, whose charts
 * sit at one height.
 */
export const CHART_FOOT_Y = 412
/** The foot of the pinned tabs, which are solid in the sky's colour: it starts to fade there, or they'd show as a band. */
const TABS_FOOT = 56
/** How far it takes to become white: to the foot of the balance, so none of it is behind the chart. */
const SKY = 120
/** How far the white takes to become the page: down past the range buttons to the first card. */
const FADE = 150
/** Over the page too, so pulling down to refresh shows no edge. */
const OVERHEAD = 1000

/**
 * Behind Net Worth: a light sky behind the balance, as Home and Calendar open on theirs; plain white behind the chart, so
 * its line and fill are the only colour there; then the page's own tint, which the white cards stand out on. Both follow
 * the line, cool while it's up and warm while it's down.
 */
export function ChartPageFade({ tint, y = CHART_FOOT_Y }: { tint: 'up' | 'down'; y?: number }) {
  const { top, page } = newTabs.chartPage[tint]
  const sky = newTabs.tints[tint][0]
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -OVERHEAD, left: 0, right: 0 }}>
      <View style={{ height: OVERHEAD + TABS_FOOT, backgroundColor: sky }} />
      <LinearGradient colors={[sky, top]} style={{ height: SKY }} />
      <View style={{ height: y - TABS_FOOT - SKY, backgroundColor: top }} />
      <LinearGradient colors={[top, page]} style={{ height: FADE }} />
    </View>
  )
}
