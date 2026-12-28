import { View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { newTabs } from '@/constants/theme'

/**
 * Where the chart's fill runs out, from the top of the scrolling page. The same on Overview and Investments, whose charts
 * sit at one height.
 */
export const CHART_FOOT_Y = 412
/** How far the white takes to become the page: down past the range buttons to the first card. */
const FADE = 150
/** Over the page too, so pulling down to refresh shows no edge. */
const OVERHEAD = 1000

/**
 * Behind Net Worth: plain white with the chart, so its line and fill are the only colour there, easing under it into the
 * page's own tint, which the white cards stand out on. The tint follows the line, cool while it's up and warm while it's down.
 */
export function ChartPageFade({ tint, y = CHART_FOOT_Y }: { tint: 'up' | 'down'; y?: number }) {
  const { top, page } = newTabs.chartPage[tint]
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -OVERHEAD, left: 0, right: 0 }}>
      <View style={{ height: OVERHEAD + y, backgroundColor: top }} />
      <LinearGradient colors={[top, page]} style={{ height: FADE }} />
    </View>
  )
}
