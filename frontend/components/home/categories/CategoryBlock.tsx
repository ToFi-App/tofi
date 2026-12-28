import { Pressable, Text, useWindowDimensions, View } from 'react-native'
import { BudgetRing } from '@/components/categories/BudgetRing'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import type { GridTile } from '@/components/home/TileRows'
import { FitText } from '@/components/ui/FitText'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { formatMaskableAmount } from '@/lib/format/money'
import { shareLabel } from '@/lib/home/categoryBlocks'

const RADIUS = 20
/** Paler with nothing in it. */
const FILLED = 0.24
const EMPTY = 0.09
const RING_STROKE = 3.5

const LARGE_PADDING = 14
/** Around a large block's amount: the page's sides, the card's and its own. */
const AROUND_LARGE = (20 + 16 + LARGE_PADDING) * 2

interface CategoryBlockProps {
  tile: GridTile
  /** Of the month's total, 0 to 1. */
  share: number
  height: number
  isLarge: boolean
}

/**
 * One category as a block of its colour: its icon with its budget round it, its share, its name and amount. The ring
 * is the category's own colour while on track, amber ahead of pace and rose over, as the amount then is.
 */
export function CategoryBlock({ tile, share, height, isLarge }: CategoryBlockProps) {
  const { isMasked } = useAmountsMasked()
  const { width } = useWindowDimensions()
  const { name, icon, color, spent, budget, state, onPress } = tile
  const isOver = state === 'over'
  const ring = isLarge ? 46 : 34
  // With no budget round it the icon is the edge, so it lines up with the name under it.
  const well = budget != null ? ring - 11 : ring - 8
  const mark = budget != null ? ring : well
  const amount = formatMaskableAmount(spent, isMasked)
  const amountStyle = [TABULAR, { color: isOver ? colors.expense : spent > 0 ? colors.textPrimary : colors.textSecondary }]
  const status = budget == null ? '' : isOver ? '. Over budget' : state === 'at-risk' ? '. Ahead of pace' : '. On budget'
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${amount}${spent > 0 ? `, ${shareLabel(share)}` : ''}${status}`}
      className="flex-1 justify-between active:opacity-60"
      style={{ height, borderRadius: RADIUS, padding: isLarge ? LARGE_PADDING : 10, backgroundColor: hexToRgba(color, spent > 0 ? FILLED : EMPTY) }}
    >
      <View className="flex-row items-start justify-between">
        <View className="items-center justify-center" style={{ width: mark, height: mark }}>
          {budget != null ? (
            <BudgetRing
              fraction={budget > 0 ? spent / budget : 0}
              color={color}
              arcColor={isOver ? colors.expense : state === 'at-risk' ? colors.warning : color}
              size={ring}
              stroke={RING_STROKE}
            />
          ) : null}
          <View className="items-center justify-center rounded-full" style={{ width: well, height: well, backgroundColor: hexToRgba(color, 0.28) }}>
            <CategoryIcon icon={icon} size={isLarge ? 19 : 14} color={color} />
          </View>
        </View>
        {spent > 0 ? <Text className="font-sansSemi text-sm text-textPrimary">{shareLabel(share)}</Text> : null}
      </View>
      <View>
        <Text className={`font-sansMed text-textPrimary ${isLarge ? 'text-base' : 'text-xs'}`} numberOfLines={1}>
          {name}
        </Text>
        {isLarge ? (
          <FitText text={amount} type={newTabsType.figure} room={width - AROUND_LARGE} style={amountStyle} />
        ) : (
          <Text className="font-sansSemi text-sm" style={amountStyle} numberOfLines={1} adjustsFontSizeToFit>
            {amount}
          </Text>
        )}
      </View>
    </Pressable>
  )
}
