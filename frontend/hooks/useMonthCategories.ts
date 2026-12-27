import { useEffect, useMemo, useState } from 'react'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { useBudgets } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { useSelectedAccountFilter } from '@/hooks/useSelectedAccountFilter'
import { filterByMonth } from '@/lib/transactions/filterByMonth'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { categoryTransactions, type CategoryMode } from '@/lib/transactions/categoryTransactions'
import { UNCATEGORIZED_ID, computeDonutSegments, type DonutSegment } from '@/lib/transactions/visualizationData'
import { monthElapsedFraction, resolveBudgetsForMonth } from '@/lib/budgets/budgetMath'
import { arrangeTiles, tileState } from '@/lib/home/categoryTiles'
import type { GridTile } from '@/components/home/TileRows'

/**
 * The viewed month's categories — Home's month and account filter — as tiles and as chart segments.
 * Shared by Home, a category's page and Charts, so they can never disagree on an amount or a ring.
 */
export function useMonthCategories() {
  const [month] = useSelectedMonth()
  const [selectedAccountId] = useSelectedAccountFilter()

  const { feed } = useTransactionFeed()
  const budgets = useBudgets()
  const categories = useCategories()

  const accountFilteredFeed = useMemo(
    () => (selectedAccountId ? feed.filter((item) => item.accountId === selectedAccountId) : feed),
    [feed, selectedAccountId],
  )
  const monthFeed = useMemo(() => filterByMonth(accountFilteredFeed, month), [accountFilteredFeed, month])
  const { spendByCategory, incomeByCategory, totalExpense, totalIncome } = useMemo(() => aggregateMonth(monthFeed), [monthFeed])

  // Budgets are effective-dated: the ring on each card must reflect the amount in force for the
  // viewed month (and vanish for months where the budget didn't exist or was stopped).
  const resolvedBudgets = useMemo(() => resolveBudgetsForMonth(budgets.data ?? [], month), [budgets.data, month])
  const elapsed = monthElapsedFraction(month)

  // A category's page and its chart slice read the same segments — otherwise the two could disagree
  // on percentage or transaction count for the same category.
  const expenseSegments = useMemo(
    () => computeDonutSegments(monthFeed, spendByCategory, categories.data ?? [], totalExpense, 'expense'),
    [monthFeed, spendByCategory, categories.data, totalExpense],
  )
  const incomeSegments = useMemo(
    () => computeDonutSegments(monthFeed, incomeByCategory, categories.data ?? [], totalIncome, 'income'),
    [monthFeed, incomeByCategory, categories.data, totalIncome],
  )

  // Driven by the segments, not by spendByCategory: a category whose transactions are all excluded
  // has no entry in that map but does have a segment (at zero), and it needs a card — the card is
  // the only way into its page, and without one those rows are unreachable from here.
  // Filtering `categories` rather than mapping the segments keeps the grid in category order.
  const expenseSegmentIds = new Set(expenseSegments.map((s) => s.categoryId))
  const incomeSegmentIds = new Set(incomeSegments.map((s) => s.categoryId))
  const expenseCategories = categories.data?.filter((c) => expenseSegmentIds.has(c.id)) ?? []
  const incomeCategories = categories.data?.filter((c) => incomeSegmentIds.has(c.id)) ?? []

  // Uncategorized isn't a real category, so it has no row in `categories` to filter for — it's
  // whatever the month total has left over once the real categories are accounted for. Without a
  // card for it the grid silently understates the month.
  const uncategorizedExpense = expenseSegments.find((s) => s.categoryId === UNCATEGORIZED_ID)
  const uncategorizedIncome = incomeSegments.find((s) => s.categoryId === UNCATEGORIZED_ID)

  function tileFor(
    category: { id: string; name: string; icon: string | null; color: string },
    spent: number,
    mode: CategoryMode,
  ): Omit<GridTile, 'wide'> {
    const budget = mode === 'expense' ? (resolvedBudgets.get(category.id)?.amount ?? null) : null
    return {
      ...category,
      spent,
      budget,
      state: tileState(spent, budget, elapsed),
    }
  }

  const expenseTiles: GridTile[] = arrangeTiles(
    [
      ...expenseCategories.map((c) => tileFor(c, spendByCategory.get(c.id) ?? 0, 'expense')),
      ...(uncategorizedExpense
        ? [tileFor({ ...uncategorizedExpense, id: UNCATEGORIZED_ID }, uncategorizedExpense.amount, 'expense')]
        : []),
    ],
    totalExpense,
  )
  const incomeTiles: GridTile[] = [
    ...incomeCategories.map((c) => tileFor(c, incomeByCategory.get(c.id) ?? 0, 'income')),
    ...(uncategorizedIncome
      ? [tileFor({ ...uncategorizedIncome, id: UNCATEGORIZED_ID }, uncategorizedIncome.amount, 'income')]
      : []),
  ].map((tile) => ({ ...tile, wide: false }))

  return {
    month,
    accountFilteredFeed,
    monthFeed,
    spendByCategory,
    incomeByCategory,
    totalExpense,
    totalIncome,
    resolvedBudgets,
    elapsed,
    expenseTiles,
    incomeTiles,
    expenseSegments,
    incomeSegments,
  }
}

/** Charts' sheet: the rows behind a slice, as props for CategoryDetailSheet. */
export function useCategorySheet({
  monthFeed,
  expenseSegments,
  incomeSegments,
}: Pick<ReturnType<typeof useMonthCategories>, 'monthFeed' | 'expenseSegments' | 'incomeSegments'>) {
  const [open, setOpen] = useState<{ categoryId: string; mode: CategoryMode } | null>(null)
  // The full segment list, uncategorized slice included: the sheet's donut draws each segment's
  // percentage of the month total, so leaving any spend out draws a gap in the ring.
  const allSegments = open?.mode === 'income' ? incomeSegments : expenseSegments
  const segment = open ? (allSegments.find((s) => s.categoryId === open.categoryId) ?? null) : null
  const transactions = useMemo(
    () => (open ? categoryTransactions(monthFeed, open.categoryId, open.mode) : []),
    [monthFeed, open],
  )
  // An edit made from inside the sheet can empty it. Close it then, rather than leave a stale ring
  // over "No transactions".
  const isEmptied = open !== null && (segment === null || transactions.length === 0)
  useEffect(() => {
    if (isEmptied) setOpen(null)
  }, [isEmptied])

  return {
    openSegment: (next: DonutSegment, mode: CategoryMode) => setOpen({ categoryId: next.categoryId, mode }),
    detail: {
      visible: open !== null,
      segment,
      mode: open?.mode ?? ('expense' as const),
      allSegments,
      transactions,
      onClose: () => setOpen(null),
    },
  }
}
