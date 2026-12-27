import { useCallback, useMemo } from 'react'
import { Text, View } from 'react-native'
import { colors, hexToRgba } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { BudgetProgress } from '@/components/budgets/BudgetProgress'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { DetailBody } from '@/components/layout/MasterDetail'
import { DayGroupedTransactions } from '@/components/transactions/DayGroupedTransactions'
import { useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { DailyBars } from '@/components/visualizations/DailyBars'
import { formatMaskableAmount } from '@/lib/format/money'
import { categoryTransactions, dailyExpense, parseCategorySelection } from '@/lib/transactions/categoryTransactions'
import { dayTotals } from '@/lib/transactions/dayTotals'
import type { HomeData } from './HomeList'

/** One category's month: what it came to, against its budget, day by day, and every row behind it. */
export function CategoryDetail({ data, selection }: { data: HomeData; selection: string }) {
  const { isMasked } = useAmountsMasked()
  const { openTransaction } = useTransactionEditorActions()
  const { mode, categoryId } = parseCategorySelection(selection) ?? { mode: 'expense' as const, categoryId: '' }
  const { monthFeed, month, elapsed } = data
  const segment = (mode === 'expense' ? data.expenseSegments : data.incomeSegments).find((s) => s.categoryId === categoryId)
  const items = useMemo(() => categoryTransactions(monthFeed, categoryId, mode), [monthFeed, categoryId, mode])
  // Every row is this category's by construction. Stable, so DayGroupedTransactions' memo holds.
  const { name = '', color = colors.textMuted, icon = null } = segment ?? {}
  const categoryFor = useCallback(() => ({ name, color, icon }), [name, color, icon])

  // Pending rows are listed below but don't count toward the settled amount, so their sum is said
  // beside it. Summed with dayTotals, so it agrees with the day headers.
  const pending = useMemo(() => {
    const totals = dayTotals(items)
    return mode === 'expense' ? totals.pendingExpense : totals.pendingIncome
  }, [items, mode])
  const days = useMemo(() => {
    const daysInMonth = new Date(month.year, month.month, 0).getDate()
    return dailyExpense(items, Math.round(daysInMonth * elapsed), (rows) => dayTotals(rows).expense)
  }, [items, month, elapsed])

  if (!segment) return null
  const budget = mode === 'expense' ? data.resolvedBudgets.get(categoryId) : undefined

  return (
    <DetailBody>
      <View className="flex-row items-center gap-3">
        <View className="items-center justify-center rounded-full" style={{ width: 48, height: 48, backgroundColor: hexToRgba(color, 0.2) }}>
          <CategoryIcon icon={icon} size={22} color={color} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-xl text-textPrimary" accessibilityRole="header">
            {name}
          </Text>
          <Text className="font-sansMed text-sm text-textPrimary">
            {Math.round(segment.percentage)}% of {mode === 'expense' ? 'spending' : 'income'}
          </Text>
        </View>
      </View>

      <View className="gap-1">
        <Text className="font-display text-3xl text-textPrimary" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
          {formatMaskableAmount(segment.amount, isMasked)}
        </Text>
        {pending > 0 ? (
          <Text className="font-sansMed text-sm text-textPrimary">{formatMaskableAmount(pending, isMasked)} pending</Text>
        ) : null}
      </View>

      {budget ? <BudgetProgress spent={segment.amount} budget={budget.amount} elapsed={elapsed} /> : null}
      {mode === 'expense' && days.some((amount) => amount > 0) ? <DailyBars amounts={days} color={color} /> : null}

      <View>
        <DayGroupedTransactions items={items} categoryFor={categoryFor} onItemPress={openTransaction} />
      </View>
    </DetailBody>
  )
}
