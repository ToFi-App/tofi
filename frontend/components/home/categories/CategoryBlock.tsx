import { Pressable, Text, View } from 'react-native'
import { BudgetRing } from '@/components/categories/BudgetRing'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import type { GridTile } from '@/components/home/TileRows'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, hexToRgba } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { formatMaskableAmount } from '@/lib/format/money'
import { shareLabel } from '@/lib/home/shareLabel'

const RADIUS = 20
/** Paler with nothing in it. */
const FILLED = 0.24
const EMPTY = 0.09
const RING = 34
const RING_STROKE = 3.5

interface CategoryBlockProps {
  tile: GridTile
  /** Of the month's total, 0 to 1. */
  share: number
  width: number
  height: number
}

/**
 * One category as a block of its colour: its icon with its budget round it, its share, its name and amount. The ring
 * is the category's own colour while on track, amber ahead of pace and rose over, as the amount then is.
 */
export function CategoryBlock({ tile, share, width, height }: CategoryBlockProps) {
  const { isMasked } = useAmountsMasked()
  const { name, icon, color, spent, budget, state, onPress } = tile
  const isOver = state === 'over'
  // With no budget round it the icon is the edge, so it lines up with the name under it.
  const well = budget != null ? RING - 11 : RING - 8
  const mark = budget != null ? RING : well
  const amount = formatMaskableAmount(spent, isMasked)
  const status = budget == null ? '' : isOver ? '. Over budget' : state === 'at-risk' ? '. Ahead of pace' : '. On budget'
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${amount}${spent > 0 ? `, ${shareLabel(share)}` : ''}${status}`}
      className="justify-between active:opacity-60"
      style={{ width, height, borderRadius: RADIUS, padding: 10, backgroundColor: hexToRgba(color, spent > 0 ? FILLED : EMPTY) }}
    >
      <View className="flex-row items-start justify-between">
        <View className="items-center justify-center" style={{ width: mark, height: mark }}>
          {budget != null ? (
            <BudgetRing
              fraction={budget > 0 ? spent / budget : 0}
              color={color}
              arcColor={isOver ? colors.expense : state === 'at-risk' ? colors.warning : color}
              size={RING}
              stroke={RING_STROKE}
            />
          ) : null}
          <View className="items-center justify-center rounded-full" style={{ width: well, height: well, backgroundColor: hexToRgba(color, 0.28) }}>
            <CategoryIcon icon={icon} size={15} color={color} />
          </View>
        </View>
        {spent > 0 ? <Text className="font-sansSemi text-sm text-textPrimary">{shareLabel(share)}</Text> : null}
      </View>
      <View>
        <Text className="font-sansMed text-xs text-textPrimary" numberOfLines={1}>
          {name}
        </Text>
        <Text
          className="font-sansSemi text-base"
          style={[TABULAR, { color: isOver ? colors.expense : spent > 0 ? colors.textPrimary : colors.textSecondary }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {amount}
        </Text>
      </View>
    </Pressable>
  )
}
