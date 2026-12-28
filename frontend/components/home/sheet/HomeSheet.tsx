import type { MonthBudget } from '@/components/home/BudgetLine'
import { BudgetProgress } from '@/components/home/sheet/BudgetProgress'
import { CategorySection } from '@/components/home/sheet/CategorySection'
import { MonthGlance } from '@/components/home/sheet/MonthGlance'
import type { GridTile } from '@/components/home/TileRows'
import { YearWrapBanner, useYearWrapShown } from '@/components/home/YearWrapBanner'
import { SectionTitle } from '@/components/home/sheet/SectionTitle'
import { Widget } from '@/components/widgets/Widget'
import type { MonthComparison } from '@/lib/budgets/monthComparison'
import type { YearMonth } from '@/lib/transactions/filterByMonth'

interface HomeSheetProps {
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

/** What's on Home's sheet with new-tabs on: a card for each thing, the budget largest. */
export function HomeSheet({ month, comparison, budget, totalIncome, totalExpense, expenseTiles, incomeTiles, onBudgets, onExpenses, onIncome, onCashFlow }: HomeSheetProps) {
  const showsYear = useYearWrapShown()
  // Starts its bar over with each month, as the figures change under it.
  const monthKey = `${month.year}-${month.month}`
  return (
    <>
      {showsYear ? <YearWrapBanner look="widget" /> : null}
      <BudgetProgress key={monthKey} budget={budget} onPress={onBudgets} />
      <MonthGlance month={month} income={totalIncome} expense={totalExpense} comparison={comparison} />
      <CategorySection title="Expenses" total={totalExpense} categories={expenseTiles} onSeeAll={onExpenses} />
      <CategorySection title="Income" total={totalIncome} categories={incomeTiles} onSeeAll={onIncome} />
      {/* After the two it connects: how the one became the other. */}
      <Widget>
        <SectionTitle title="Cash flow" onPress={onCashFlow} />
      </Widget>
    </>
  )
}
