import { Text, View } from 'react-native'
import type { MonthBudget } from '@/components/home/BudgetLine'
import type { GridTile } from '@/components/home/TileRows'
import { YearWrapBanner, useYearWrapShown } from '@/components/home/YearWrapBanner'
import { BudgetWidget } from '@/components/widgets/BudgetWidget'
import { CategoriesWidget } from '@/components/widgets/CategoriesWidget'
import { MoneyInWidget } from '@/components/widgets/MoneyInWidget'
import { SavingsWidget } from '@/components/widgets/SavingsWidget'
import { WidgetRow } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'
import { PillButton } from '@/components/home/PillButton'
import { SpendingComparison } from '@/components/visualizations/SpendingComparison'
import type { MonthComparison } from '@/lib/budgets/monthComparison'
import type { YearMonth } from '@/lib/transactions/filterByMonth'

interface HomeWidgetsProps {
  month: YearMonth
  comparison: MonthComparison
  budget: MonthBudget | null
  totalIncome: number
  totalExpense: number
  expenseTiles: GridTile[]
  incomeTiles: GridTile[]
  onBudgets: () => void
  onExpenses: () => void
  onIncome: () => void
  onCashFlow: () => void
}

/** What's on Home's sheet: how the budget is holding up, how the month compares, then where money went and came from. */
export function HomeWidgets({ month, comparison, budget, totalIncome, totalExpense, expenseTiles, incomeTiles, onBudgets, onExpenses, onIncome, onCashFlow }: HomeWidgetsProps) {
  const showsYear = useYearWrapShown()
  return (
    <>
      {showsYear ? <YearWrapBanner look="widget" /> : null}
      <View className="flex-row items-center justify-between pt-1">
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
          Overview
        </Text>
        <PillButton label="Cash flow" onPress={onCashFlow} />
      </View>
      <BudgetWidget budget={budget} onPress={onBudgets} />
      <WidgetRow>
        <SavingsWidget income={totalIncome} expense={totalExpense} />
        <SpendingComparison month={month} comparison={comparison} look="widget" />
      </WidgetRow>
      <CategoriesWidget categories={expenseTiles.map((t) => ({ id: t.id, name: t.name, color: t.color, amount: t.spent }))} onPress={onExpenses} />
      <MoneyInWidget total={totalIncome} categories={incomeTiles} onPress={onIncome} />
    </>
  )
}
