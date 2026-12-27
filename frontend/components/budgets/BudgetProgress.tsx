import { Text, View } from 'react-native'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { budgetStatus } from '@/lib/budgets/budgetMath'
import { formatMaskableAmount } from '@/lib/format/money'
import { PaceBar } from './PaceBar'
import { statusColor } from './statusColor'

const STATUS_LABEL = { over: 'Over budget', 'at-risk': 'Ahead of pace', 'on-track': 'On track' } as const
const TABULAR = { fontVariant: ['tabular-nums' as const] }

/** One category against its budget: the bar, what's been spent of it, and how that's going. */
export function BudgetProgress({ spent, budget, elapsed }: { spent: number; budget: number; elapsed: number }) {
  const { isMasked } = useAmountsMasked()
  const status = budgetStatus(spent, budget, elapsed)
  const color = statusColor(status)
  return (
    <View className="gap-2">
      <PaceBar spent={spent} budget={budget} elapsed={elapsed} color={color} />
      <View className="flex-row flex-wrap items-center justify-between gap-x-3">
        <Text className="font-sansMed text-sm text-textPrimary" style={TABULAR}>
          {formatMaskableAmount(spent, isMasked)} of {formatMaskableAmount(budget, isMasked)} budgeted
        </Text>
        <Text className="font-sansSemi text-sm" style={{ color }}>
          {STATUS_LABEL[status]}
        </Text>
      </View>
    </View>
  )
}
