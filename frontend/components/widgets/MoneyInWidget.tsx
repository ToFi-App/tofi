import { Text, View } from 'react-native'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import type { GridTile } from '@/components/home/TileRows'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'

/** How many kinds of income it lists; the page it opens has them all. */
const ROWS = 3
const BAR = 12
const ICON = 32

/** What came in this month: the total, how it splits, and the biggest kinds of income by name. */
export function MoneyInWidget({ total, categories, onPress }: { total: number; categories: GridTile[]; onPress: () => void }) {
  const { isMasked } = useAmountsMasked()
  const ranked = categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent)
  return (
    <Widget hasArrow icon="arrow-down-circle" title="Money in" color={colors.income} onPress={onPress} accessibilityLabel={`Money in, ${wholeDollars(total, isMasked)}. ${ranked.slice(0, ROWS).map((c) => `${c.name} ${wholeDollars(c.spent, isMasked)}`).join(', ')}. See all`}>
      <Text className="mt-2" style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {wholeDollars(total, isMasked)}
      </Text>
      <View className="mt-3 flex-row overflow-hidden rounded-full" style={{ height: BAR, gap: 2, backgroundColor: ranked.length > 0 ? undefined : newTabs.rule }}>
        {ranked.map((c) => (
          <View key={c.id} style={{ flex: c.spent, backgroundColor: c.color }} />
        ))}
      </View>
      {ranked.length > 0 ? (
        <View className="mt-3 gap-3">
          {ranked.slice(0, ROWS).map((c) => (
            <View key={c.id} className="flex-row items-center gap-3">
              <View className="items-center justify-center" style={{ width: ICON, height: ICON, borderRadius: ICON / 2, backgroundColor: hexToRgba(c.color, 0.18) }}>
                <CategoryIcon icon={c.icon} size={16} color={c.color} />
              </View>
              <Text className="flex-1 font-sansMed text-base text-textPrimary" numberOfLines={1}>
                {c.name}
              </Text>
              <Text className="font-sansSemi text-base text-textPrimary" style={TABULAR}>
                {wholeDollars(c.spent, isMasked)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Widget>
  )
}
