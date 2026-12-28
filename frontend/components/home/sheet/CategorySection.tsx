import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { SectionTitle } from '@/components/home/sheet/SectionTitle'
import type { GridTile } from '@/components/home/TileRows'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, hexToRgba } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'
import { REST, topShares } from '@/lib/home/topShares'

const ROWS = 6
const HEIGHT = 52
const RADIUS = 16
/** The least a row is filled, so its icon always sits on its colour. */
const LEAST = HEIGHT

/**
 * The month's expenses or its income, one design for both. Biggest first, each category a row filled across in its colour, as far as it goes
 * against the biggest. A row opens its category; the title and the last row, once there are more, open them all.
 */
export function CategorySection({ title, total, categories, onSeeAll }: { title: 'Expenses' | 'Income'; total: number; categories: GridTile[]; onSeeAll: () => void }) {
  const { isMasked } = useAmountsMasked()
  const tiles = new Map(categories.map((c) => [c.id, c]))
  const shares = topShares(categories.map((c) => ({ id: c.id, name: c.name, color: c.color, amount: c.spent })), ROWS, colors.textMuted)
  const biggest = Math.max(...shares.map((s) => s.amount), 1)

  return (
    <Widget>
      <SectionTitle title={title} value={wholeDollars(total, isMasked)} onPress={onSeeAll} accessibilityLabel={`${title}, ${wholeDollars(total, isMasked)}. See all categories`} />
      <View className="mt-3 gap-1.5">
        {shares.length === 0 ? <Text className="font-sansMed text-base text-textSecondary">{title === 'Expenses' ? 'Nothing spent yet' : 'Nothing in yet'}</Text> : null}
        {shares.map(({ id, name, color, amount }) => (
          <Pressable
            key={id}
            onPress={tiles.get(id)?.onPress ?? onSeeAll}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${wholeDollars(amount, isMasked)}`}
            className="overflow-hidden active:opacity-60"
            style={{ height: HEIGHT, borderRadius: RADIUS, backgroundColor: hexToRgba(color, 0.07) }}
          >
            <View className="absolute inset-y-0 left-0" style={{ width: `${(amount / biggest) * 100}%`, minWidth: LEAST, borderRadius: RADIUS, backgroundColor: hexToRgba(color, 0.26) }} />
            <View className="flex-1 flex-row items-center gap-4 pr-4">
              <View className="items-center justify-center" style={{ width: LEAST }}>
                {id === REST ? <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} /> : <CategoryIcon icon={tiles.get(id)?.icon} size={22} color={color} />}
              </View>
              <Text className="-ml-1 flex-1 font-sansMed text-base text-textPrimary" numberOfLines={1}>
                {name}
              </Text>
              <Text className="font-sansSemi text-base text-textPrimary" style={TABULAR}>
                {wholeDollars(amount, isMasked)}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Widget>
  )
}
