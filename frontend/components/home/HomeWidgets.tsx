import type { MonthBudget } from '@/components/home/BudgetLine'
import type { GridTile } from '@/components/home/TileRows'
import { YearWrapBanner, useYearWrapShown } from '@/components/home/YearWrapBanner'
import { BudgetWidget } from '@/components/widgets/BudgetWidget'
import { CategoriesWidget } from '@/components/widgets/CategoriesWidget'
import { LinksWidget } from '@/components/widgets/LinksWidget'
import { SavingsWidget } from '@/components/widgets/SavingsWidget'
import { SpendingWidget } from '@/components/widgets/SpendingWidget'
import { WeekWidget } from '@/components/widgets/WeekWidget'
import { WidgetRow } from '@/components/widgets/Widget'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import type { MonthComparison } from '@/lib/budgets/monthComparison'
import { wholeDollars } from '@/lib/format/money'
import type { DaySpend } from '@/lib/home/widgets'
import type { YearMonth } from '@/lib/transactions/filterByMonth'

interface HomeWidgetsProps {
  month: YearMonth
  comparison: MonthComparison
  budget: MonthBudget | null
  totalIncome: number
  totalExpense: number
  expenseTiles: GridTile[]
  /** The last seven days, only while the month in view is this one. */
  week: DaySpend[] | null
  onBudgets: () => void
  onExpenses: () => void
  onIncome: () => void
  onCashFlow: () => void
}

/** What's on Home's sheet: how the month is going, then where the money went, then the rest. */
export function HomeWidgets({ month, comparison, budget, totalIncome, totalExpense, expenseTiles, week, onBudgets, onExpenses, onIncome, onCashFlow }: HomeWidgetsProps) {
  const { isMasked } = useAmountsMasked()
  const showsYear = useYearWrapShown()
  return (
    <>
      <SpendingWidget month={month} comparison={comparison} />
      <WidgetRow>
        <BudgetWidget budget={budget} onPress={onBudgets} />
        <SavingsWidget income={totalIncome} expense={totalExpense} />
      </WidgetRow>
      <CategoriesWidget categories={expenseTiles.map((t) => ({ id: t.id, name: t.name, color: t.color, amount: t.spent }))} onPress={onExpenses} />
      {week || showsYear ? (
        <WidgetRow>
          {week ? <WeekWidget days={week} /> : null}
          {showsYear ? <YearWrapBanner look="widget" /> : null}
        </WidgetRow>
      ) : null}
      <LinksWidget
        links={[
          { icon: 'arrow-down', gradient: 'green', label: 'Money in', value: wholeDollars(totalIncome, isMasked), onPress: onIncome },
          { icon: 'swap-horizontal', gradient: 'blue', label: 'Cash flow', onPress: onCashFlow },
        ]}
      />
    </>
  )
}
