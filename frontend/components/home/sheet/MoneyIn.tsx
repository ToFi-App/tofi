import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import type { GridTile } from '@/components/home/TileRows'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'

const ICON = 48
/** How many kinds of income it names; the page it opens has them all. */
const NAMED = 3

/** What came in this month, on one line in green. With more than one kind of income, the biggest are listed under it. */
export function MoneyIn({ total, categories, onPress }: { total: number; categories: GridTile[]; onPress: () => void }) {
  const { isMasked } = useAmountsMasked()
  const ranked = categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent)
  const biggest = ranked.at(0)
  const color = biggest?.color ?? colors.income
  const listed = ranked.length > 1 ? ranked.slice(0, NAMED) : []
  const caption = !biggest ? 'Nothing in yet' : ranked.length === 1 ? biggest.name : `${ranked.length} kinds of income`

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Money in, ${wholeDollars(total, isMasked)}. ${listed.length > 0 ? listed.map((c) => `${c.name} ${wholeDollars(c.spent, isMasked)}`).join(', ') : caption}`}
      className="active:opacity-60"
    >
      <View className="flex-row items-center gap-3">
        <View className="items-center justify-center rounded-full" style={{ width: ICON, height: ICON, backgroundColor: hexToRgba(color, 0.18) }}>
          <CategoryIcon icon={biggest?.icon ?? 'income'} size={24} color={color} />
        </View>
        <View className="flex-1">
          <Text style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
            Money in
          </Text>
          <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={1}>
            {caption}
          </Text>
        </View>
        <Text style={[newTabsType.figure, TABULAR, { color: total > 0 ? colors.income : colors.textPrimary }]} numberOfLines={1}>
          {wholeDollars(total, isMasked)}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} style={{ marginLeft: -6 }} />
      </View>
      {listed.length > 0 ? (
        <View className="mt-3 gap-3" style={{ paddingLeft: ICON + 12 }}>
          {listed.map((c) => (
            <View key={c.id} className="flex-row items-center gap-2">
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.color }} />
              <Text className="flex-1 font-sansMed text-base text-textPrimary" numberOfLines={1}>
                {c.name}
              </Text>
              {/* In line with the total, short of the arrow. */}
              <Text className="mr-5 font-sansSemi text-base text-textPrimary" style={TABULAR}>
                {wholeDollars(c.spent, isMasked)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  )
}
