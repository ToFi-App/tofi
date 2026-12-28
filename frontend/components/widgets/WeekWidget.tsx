import { Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'
import type { DaySpend } from '@/lib/home/widgets'

const BAR_HEIGHT = 58
const BLUE = newTabs.gradients.blue

/** Each of the last seven days' spending as a bar, today at the end. */
export function WeekWidget({ days }: { days: DaySpend[] }) {
  const { isMasked } = useAmountsMasked()
  const total = days.reduce((sum, d) => sum + d.amount, 0)
  const biggest = Math.max(...days.map((d) => d.amount))
  return (
    <Widget grow icon="bar-chart" title="Last 7 days" color={BLUE[1]} accessibilityLabel={`Last 7 days. ${wholeDollars(total, isMasked)} spent`} style={{ minHeight: 168 }}>
      <Text className="mt-1" style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]}>
        {wholeDollars(total, isMasked)}
      </Text>
      <View className="mt-auto flex-row gap-1.5 pt-2">
        {days.map((day, i) => (
          <View key={day.dateKey} className="flex-1 items-center gap-1">
            <View className="w-full justify-end" style={{ height: BAR_HEIGHT }}>
              {day.amount > 0 ? (
                <LinearGradient colors={BLUE} style={{ height: Math.max(8, (day.amount / biggest) * BAR_HEIGHT), borderRadius: 5 }} />
              ) : (
                <View style={{ height: 4, borderRadius: 2, backgroundColor: hexToRgba(BLUE[0], 0.2) }} />
              )}
            </View>
            <Text className="font-sansMed text-xs" style={{ color: i === days.length - 1 ? BLUE[1] : colors.textSecondary }}>
              {day.letter}
            </Text>
          </View>
        ))}
      </View>
    </Widget>
  )
}
