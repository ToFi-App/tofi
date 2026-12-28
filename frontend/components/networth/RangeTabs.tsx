import { Pressable, Text, View } from 'react-native'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabs, shadow } from '@/constants/theme'
import type { TrendRange } from '@/lib/accounts/netWorthHistory'
import { haptics } from '@/lib/ui/haptics'

/** Each range read aloud, and the caption under a headline measured over it. */
export const RANGE_LABELS: Record<TrendRange, string> = {
  '1W': 'Past week',
  '1M': 'Past month',
  '3M': 'Past 3 months',
  YTD: 'Year to date',
  '1Y': 'Past year',
  '5Y': 'Past 5 years',
  ALL: 'All time',
}

/**
 * The Net Worth tab's chart ranges, as a row of words with the chosen one in a filled pill, all in
 * the chart line's colour: gain green when the window ended up, loss red when it ended down. The row
 * reads as part of the chart it steers, and says which way the window went at a glance. No rules
 * above or below. Null selects none (a window moved by hand).
 */
export function RangeTabs({
  ranges,
  value,
  onChange,
  isUp,
}: {
  ranges: TrendRange[]
  value: TrendRange | null
  onChange: (range: TrendRange) => void
  /** Which way the chart's window went, as its line is coloured (trendIsUp). */
  isUp: boolean
}) {
  // On a tinted page, a neutral switch: the chart and the page already say which way it went.
  const isNew = usePageTint() != null
  const color = isUp ? colors.gain : colors.loss
  return (
    <View
      className={isNew ? 'mx-4 my-1.5 flex-row p-1' : 'flex-row px-3 py-1.5'}
      style={isNew ? { borderRadius: 22, backgroundColor: newTabs.track } : undefined}
    >
      {ranges.map((range) => {
        const isSelected = range === value
        return (
          <Pressable
            key={range}
            onPress={() => {
              if (!isSelected) haptics.select()
              onChange(range)
            }}
            accessibilityRole="button"
            accessibilityLabel={RANGE_LABELS[range]}
            accessibilityState={{ selected: isSelected }}
            className="flex-1 items-center justify-center"
            hitSlop={isNew ? { top: 4, bottom: 4 } : undefined}
            style={isNew ? [{ height: 36, borderRadius: 18 }, isSelected ? { backgroundColor: colors.surface, ...shadow.chip } : null] : { height: 40 }}
          >
            <View className="rounded-full px-3 py-1.5" style={isSelected && !isNew ? { backgroundColor: color } : undefined}>
              <Text
                className="font-sansSemi text-sm"
                style={{ color: isNew ? (isSelected ? colors.textPrimary : colors.textSecondary) : isSelected ? colors.surface : color }}
              >
                {range === 'ALL' ? 'All' : range}
              </Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
