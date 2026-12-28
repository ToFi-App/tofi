import { Text, View } from 'react-native'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { statusColor } from '@/components/budgets/statusColor'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'

const BAR = 20
/** How far the mark for today stands out of the bar, above and below. */
const OVERHANG = 5

/**
 * The month's budgets, first on Home: what's left, over a bar of what's spent. The mark on the bar is where an even
 * pace would be today; once over, it's the budget itself, with the bar running on past it. Teal on track, amber ahead
 * of pace, rose over. The way in to setting a budget before there is one.
 */
export function BudgetWidget({ budget, onPress }: { budget: MonthBudget | null; onPress: () => void }) {
  const { isMasked } = useAmountsMasked()
  if (!budget) {
    return (
      <Widget hasArrow icon="wallet" title="Budget" color={colors.primary} onPress={onPress} accessibilityLabel="Set a monthly budget">
        <Text className="mt-2" style={[newTabsType.figure, { color: colors.textPrimary }]}>
          Set a budget
        </Text>
        <View className="mt-3" style={{ height: BAR, borderRadius: BAR / 2, backgroundColor: newTabs.rule }} />
      </Widget>
    )
  }

  const { spent, elapsed } = budget
  const total = budget.budget
  const color = statusColor(budget.status)
  const isOver = spent > total
  const evenPace = elapsed > 0 && elapsed < 1 ? total * elapsed : null
  // The bar spans the larger of the two, so going over runs past the budget's mark.
  const scale = Math.max(total, spent, 1)
  const mark = isOver ? total / scale : evenPace != null ? evenPace / scale : null
  const figure = `${wholeDollars(Math.abs(total - spent), isMasked)} ${isOver ? 'over' : 'left'}`
  const spentOf = `${wholeDollars(spent, isMasked)} of ${wholeDollars(total, isMasked)} spent`
  const isAhead = evenPace != null && spent > evenPace
  const pace = evenPace != null && !isOver ? `${wholeDollars(Math.abs(evenPace - spent), isMasked)} ${isAhead ? 'over' : 'under'} pace` : null

  return (
    <Widget hasArrow icon="wallet" title="Budget" color={color} onPress={onPress} accessibilityLabel={`Budget. ${figure}. ${spentOf}${pace ? `. ${pace}` : ''}`}>
      <Text className="mt-2" style={[newTabsType.title, TABULAR, { color: isOver ? colors.expense : colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {figure}
      </Text>
      <View className="mt-3 justify-center" style={{ height: BAR + OVERHANG * 2 }}>
        <View className="overflow-hidden" style={{ height: BAR, borderRadius: BAR / 2, backgroundColor: newTabs.rule }}>
          {/* At least as wide as it is tall, so a first small purchase still shows as a rounded end. */}
          {spent > 0 ? <View style={{ width: `${(spent / scale) * 100}%`, minWidth: BAR, height: BAR, borderRadius: BAR / 2, backgroundColor: color }} /> : null}
        </View>
        {mark != null ? (
          <View className="absolute inset-y-0" style={{ left: `${mark * 100}%`, marginLeft: -2.5, width: 5, borderRadius: 2.5, backgroundColor: colors.textPrimary, borderWidth: 1, borderColor: colors.surface }} />
        ) : null}
      </View>
      <View className="mt-2 flex-row justify-between gap-2">
        <Text className="shrink font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1}>
          {spentOf}
        </Text>
        {pace ? (
          <Text className="font-sansSemi text-sm" style={[TABULAR, { color }]} numberOfLines={1}>
            {pace}
          </Text>
        ) : null}
      </View>
    </Widget>
  )
}
