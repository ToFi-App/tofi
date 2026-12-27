import { Text, View } from 'react-native'
import { colors } from '@/constants/theme'

const BAR_MAX = 50
/** With this many days the bars sit close and only every fifth is numbered. */
const DENSE = 12

/** A month's spending as one bar a day, up to its last day so far. */
export function DailyBars({ amounts, color }: { amounts: number[]; color: string }) {
  const max = Math.max(...amounts, 1)
  const isDense = amounts.length > DENSE
  return (
    <View
      className="flex-row"
      style={{ gap: isDense ? 3 : 8 }}
      accessible
      accessibilityLabel={`Spending on ${amounts.filter((a) => a > 0).length} of ${amounts.length} days`}
    >
      {amounts.map((amount, i) => (
        <View key={i} className="flex-1 items-center justify-end" style={{ height: BAR_MAX + 22, gap: 6 }}>
          <View
            className="self-stretch"
            style={{
              height: Math.max(3, (amount / max) * BAR_MAX),
              borderRadius: isDense ? 3 : 6,
              backgroundColor: amount > 0 ? color : colors.border,
            }}
          />
          {/* Wider than its bar and centred on it, so a two-digit day isn't cut on a thin one. */}
          <Text className="font-sans text-xs text-textPrimary" style={{ height: 16, width: 24, textAlign: 'center' }}>
            {!isDense || (i + 1) % 5 === 0 ? i + 1 : ''}
          </Text>
        </View>
      ))}
    </View>
  )
}
