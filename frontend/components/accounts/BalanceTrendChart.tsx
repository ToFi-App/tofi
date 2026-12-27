import { Text, View } from 'react-native'
import { RangeTabs } from '@/components/networth/RangeTabs'
import { TrendChart } from '@/components/visualizations/TrendChart'
import type { BalanceTrend } from '@/hooks/useBalanceTrend'
import type { TrendRange } from '@/lib/accounts/netWorthHistory'

const RANGES: TrendRange[] = ['1M', '3M', 'YTD', '1Y', 'ALL']
const CHART_HEIGHT = 200

/**
 * A balance's line and its range tabs, over the state useBalanceTrend holds. Tapping or scrubbing a
 * point reads it into the headline above. Its gestures are sideways only, so a vertical swipe over it
 * still scrolls the page.
 */
export function BalanceTrendChart({ trend, isLoading }: { trend: BalanceTrend; isLoading: boolean }) {
  return (
    <View>
      <View style={{ height: CHART_HEIGHT }}>
        {trend.points.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <Text className="font-sans text-sm text-textPrimary">{isLoading ? 'Loading history…' : 'No history yet'}</Text>
          </View>
        ) : (
          <TrendChart
            points={trend.points}
            slots={trend.slots}
            granularity={trend.granularity}
            slotStart={trend.buckets.first}
            slotCount={trend.buckets.count}
            baseline={trend.baseline}
            isUp={trend.isGood}
            selectedIndex={trend.selectedIndex}
            onSelect={trend.handleSelect}
            onZoomStart={trend.handleZoomStart}
            onZoomEnd={trend.handleZoomEnd}
            onZoom={trend.handleZoom}
            height={CHART_HEIGHT}
            gradientId="balanceArea"
          />
        )}
      </View>
      <RangeTabs ranges={RANGES} value={trend.activeRange} onChange={trend.chooseRange} isUp={trend.isGood} />
    </View>
  )
}
