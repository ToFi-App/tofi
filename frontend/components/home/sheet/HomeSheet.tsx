import type { MonthBudget } from '@/components/home/BudgetLine'
import { PillButton } from '@/components/home/PillButton'
import { BudgetRuler } from '@/components/home/sheet/BudgetRuler'
import { MoneyIn } from '@/components/home/sheet/MoneyIn'
import { MonthGlance } from '@/components/home/sheet/MonthGlance'
import { WhereItWent } from '@/components/home/sheet/WhereItWent'
import type { GridTile } from '@/components/home/TileRows'
import { YearWrapBanner, useYearWrapShown } from '@/components/home/YearWrapBanner'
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

/** What's on Home's sheet with new-tabs on: sections straight on the white, the budget first and largest. */
export function HomeSheet({ month, comparison, budget, totalIncome, totalExpense, expenseTiles, incomeTiles, onBudgets, onExpenses, onIncome, onCashFlow }: HomeSheetProps) {
  const showsYear = useYearWrapShown()
  // Starts its bar over with each month, as the figures change under it.
  const monthKey = `${month.year}-${month.month}`
  return (
    <>
      <BudgetRuler key={monthKey} month={month} budget={budget} onPress={onBudgets} trailing={<PillButton label="Cash flow" onPress={onCashFlow} />} />
      <MonthGlance month={month} income={totalIncome} expense={totalExpense} comparison={comparison} />
      <WhereItWent total={totalExpense} categories={expenseTiles} onSeeAll={onExpenses} />
      <MoneyIn total={totalIncome} categories={incomeTiles} onPress={onIncome} />
      {showsYear ? <YearWrapBanner look="widget" /> : null}
    </>
  )
}
