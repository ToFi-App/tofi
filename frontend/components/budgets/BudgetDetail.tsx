import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { colors } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useBudgetLimit } from '@/hooks/useBudgetLimit'
import { DetailBody } from '@/components/layout/MasterDetail'
import { RecentTransactions } from '@/components/transactions/RecentTransactions'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { dailyAllowance } from '@/lib/budgets/budgetMath'
import { MASKED_AMOUNT, formatMaskableAmount } from '@/lib/format/money'
import { categoryTransactions } from '@/lib/transactions/categoryTransactions'
import { monthLabel } from '@/lib/transactions/filterByMonth'
import { BudgetProgress } from './BudgetProgress'
import { CategoryWell, budgetDollars } from './BudgetRows'
import type { BudgetsData } from './BudgetsScreen'
import { StepButton } from './StepButton'

const TABULAR = { fontVariant: ['tabular-nums' as const] }

/** One budget: what's left, its pace, its limit to raise or lower, and what it went on. */
export function BudgetDetail({
  data,
  row: { budget, category, spent },
  onEdit,
}: {
  data: BudgetsData
  row: BudgetsData['rows'][number]
  /** Opens the editor on the limit showing here. */
  onEdit: (limit: number) => void
}) {
  const { month, monthFeed, elapsed, daysLeft, categoryById } = data
  const { isMasked } = useAmountsMasked()
  const limit = useBudgetLimit(budget, month)
  const items = useMemo(() => categoryTransactions(monthFeed, category.id, 'expense'), [monthFeed, category.id])
  const left = limit.amount - spent
  const perDay = left > 0 ? dailyAllowance(left, month) : null

  return (
    <DetailBody>
      <View className="flex-row items-center gap-3">
        <CategoryWell category={category} size={48} />
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-xl text-textPrimary" accessibilityRole="header">
            {category.name}
          </Text>
          <Text className="font-sansMed text-sm text-textPrimary">
            {daysLeft != null ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left in ${monthLabel(month)}` : monthLabel(month)}
          </Text>
        </View>
      </View>

      {limit.error ? <ErrorBanner message={limit.error} onDismiss={limit.dismissError} /> : null}

      <View className="flex-row items-baseline gap-2">
        <Text
          className="shrink font-display text-3xl"
          style={[TABULAR, { color: left < 0 ? colors.expense : colors.textPrimary }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatMaskableAmount(Math.abs(left), isMasked)}
        </Text>
        <Text className="font-sansMed text-base text-textPrimary">{left < 0 ? 'over' : 'left'}</Text>
      </View>

      <BudgetProgress spent={spent} budget={limit.amount} elapsed={elapsed} />

      {perDay != null ? (
        <View className="rounded-xl bg-surfaceRaised p-4">
          <Text className="font-sans text-base text-textPrimary">
            Spend up to <Text className="font-sansSemi">{formatMaskableAmount(perDay, isMasked)} a day</Text> to stay inside this budget.
          </Text>
        </View>
      ) : null}

      <View className="flex-row items-center justify-between gap-3">
        <Text className="font-sansSemi text-base text-textPrimary">Monthly limit</Text>
        <View className="flex-row items-center gap-3">
          <StepButton outlined icon="remove" label="Lower the limit" onPress={() => limit.step(-1)} disabled={!limit.canLower} />
          <Text className="font-display text-lg text-textPrimary" style={TABULAR}>
            {isMasked ? MASKED_AMOUNT : budgetDollars(limit.amount)}
          </Text>
          <StepButton outlined icon="add" label="Raise the limit" onPress={() => limit.step(1)} />
        </View>
      </View>

      {/* The exact amount, the alert, and stopping the budget. A limit just stepped is saved on the
          way, so it can't land over what the sheet saves. */}
      <Button
        label="Edit budget and alert"
        variant="secondary"
        onPress={() => {
          void limit.flush()
          onEdit(limit.amount)
        }}
      />

      <RecentTransactions items={items} categoryById={categoryById} emptyLabel="Nothing spent here this month" />
    </DetailBody>
  )
}
