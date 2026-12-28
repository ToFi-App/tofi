import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { statusColor } from '@/components/budgets/statusColor'
import { GradientRing } from '@/components/widgets/GradientRing'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, newTabsType, type NewTabsGradient } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import type { BudgetStatus } from '@/lib/budgets/budgetMath'
import { wholeDollars } from '@/lib/format/money'

/** Teal on track, amber ahead of pace, rose over: the same reading as everywhere else in the app. */
function gradientFor(status: BudgetStatus): NewTabsGradient {
  const color = statusColor(status)
  return color === colors.expense ? 'rose' : color === colors.warning ? 'amber' : 'teal'
}

/** How much of the month's budgets is spent, as a ring, and what's left. The way in to setting one before there is any. */
export function BudgetWidget({ budget, onPress }: { budget: MonthBudget | null; onPress: () => void }) {
  const { isMasked } = useAmountsMasked()
  const color = budget ? statusColor(budget.status) : colors.primary
  const used = budget && budget.budget > 0 ? budget.spent / budget.budget : 0
  const left = budget ? budget.budget - budget.spent : 0
  const caption = budget ? `${wholeDollars(Math.abs(left), isMasked)} ${left < 0 ? 'over' : 'left'}` : 'Set a budget'

  return (
    <Widget grow hasArrow icon="wallet" title="Budget" color={color} onPress={onPress} accessibilityLabel={budget ? `Budget. ${Math.round(used * 100)}% used, ${caption}` : 'Set a monthly budget'}>
      <View className="mt-3 items-center gap-2">
        <GradientRing id="budget-ring" fraction={used} gradient={budget ? gradientFor(budget.status) : 'teal'} size={104} stroke={14}>
          {budget ? (
            <Text style={[newTabsType.small, TABULAR, { color: colors.textPrimary }]}>{Math.round(used * 100)}%</Text>
          ) : (
            <Ionicons name="add" size={28} color={colors.primary} />
          )}
        </GradientRing>
        <Text className="font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1}>
          {caption}
        </Text>
      </View>
    </Widget>
  )
}
