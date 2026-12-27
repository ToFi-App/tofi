import { useCallback, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { pageBackdrop } from '@/constants/theme'
import { useBudgets } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { useFeedLoadErrors } from '@/hooks/useFeedLoadErrors'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { MasterDetail } from '@/components/layout/MasterDetail'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { monthElapsedFraction, monthKey, resolveBudgetsForMonth } from '@/lib/budgets/budgetMath'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { filterByMonth } from '@/lib/transactions/filterByMonth'
import { AddBudgetSheet } from './AddBudgetList'
import { BudgetDetail } from './BudgetDetail'
import { BudgetsList } from './BudgetsList'
import { useBudgetEditor } from './useBudgetEditor'

/** Everything both panes read about the viewed month's budgets, worked out once. */
function useBudgetsData() {
  const [month] = useSelectedMonth()
  // Every account, whatever Home is filtered to: a budget covers the category, not one card's share.
  const { feed, isLoading, error, dismissError: dismissFeedError, refresh: refreshFeed } = useTransactionFeed()
  const budgets = useBudgets()
  // The budgets request isn't part of the feed, so it's dismissed and retried alongside it.
  const {
    error: budgetsError,
    dismiss: dismissBudgetsError,
    retryFailed: retryBudgets,
  } = useFeedLoadErrors([{ error: budgets.error, retry: budgets.refetch }])
  const dismissError = useCallback(() => {
    dismissFeedError()
    dismissBudgetsError()
  }, [dismissFeedError, dismissBudgetsError])
  const refresh = useCallback(async () => {
    await Promise.all([refreshFeed(), retryBudgets()])
  }, [refreshFeed, retryBudgets])
  const categoryList = useCategories()
  const categories = useMemo(() => categoryList.data ?? [], [categoryList.data])
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])

  // Budgets are effective-dated: the viewed month sees whatever amount was in force then, so
  // browsing back never rewrites history with today's numbers.
  const resolved = useMemo(() => resolveBudgetsForMonth(budgets.data ?? [], month), [budgets.data, month])
  const monthFeed = useMemo(() => filterByMonth(feed, month), [feed, month])
  const { spendByCategory } = useMemo(() => aggregateMonth(monthFeed), [monthFeed])

  // Largest first, so the biggest budgets lead the list. A budget whose category has since been
  // deleted has nothing to show or edit, so it's left out.
  const rows = useMemo(
    () =>
      [...resolved.values()]
        .flatMap((budget) => {
          const category = categoryById.get(budget.categoryId)
          return category ? [{ budget, category, spent: spendByCategory.get(category.id) ?? 0 }] : []
        })
        .sort((a, b) => b.budget.amount - a.budget.amount),
    [resolved, categoryById, spendByCategory],
  )

  const elapsed = monthElapsedFraction(month)
  const isCurrentMonth = elapsed > 0 && elapsed < 1
  const daysLeft = isCurrentMonth ? new Date(month.year, month.month, 0).getDate() - new Date().getDate() + 1 : null

  return {
    month,
    feed,
    monthFeed,
    categories,
    categoryById,
    resolved,
    rows,
    elapsed,
    daysLeft,
    error: error ?? budgetsError,
    dismissError,
    isLoading: isLoading || budgets.isLoading,
    hasNoCategories: !categoryList.isLoading && categories.length === 0,
    refresh,
  }
}
export type BudgetsData = ReturnType<typeof useBudgetsData>

/** Budgets: how the month is going against them, and each one's pace, limit and spending. */
export function BudgetsScreen({ id }: { id?: string }) {
  const data = useBudgetsData()
  const { rows } = data
  const refreshControl = usePullToRefresh(data.refresh)
  const editor = useBudgetEditor(data)
  const [isAdding, setIsAdding] = useState(false)

  if (data.isLoading) return <LoadingScreen />
  if (data.hasNoCategories) {
    return (
      <View style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }}>
        <EmptyState message="No categories yet. Add one in Settings, under Categories, to start budgeting." />
      </View>
    )
  }

  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="Add budget" onPress={() => setIsAdding(true)} />
      </Stack.Toolbar>
      <MasterDetail
        tab="budgets"
        routeId={id}
        defaultId={rows[0]?.category.id ?? null}
        exists={(categoryId) => rows.some((row) => row.category.id === categoryId)}
        emptyDetail="No budget here this month"
        refreshControl={refreshControl}
        renderList={(selectedId, select) => (
          <BudgetsList data={data} selectedId={selectedId} onSelect={select} onAdd={editor.open} />
        )}
        renderDetail={(categoryId) => {
          const row = rows.find((r) => r.category.id === categoryId)
          // Keyed by month as well: a limit being stepped belongs to the month it was started in.
          return row ? <BudgetDetail key={monthKey(data.month)} data={data} row={row} onEdit={(limit) => editor.open(categoryId, limit)} /> : null
        }}
      />
      <AddBudgetSheet
        visible={isAdding}
        onClose={() => setIsAdding(false)}
        data={data}
        onPick={(categoryId) => {
          setIsAdding(false)
          editor.open(categoryId)
        }}
      />
      {editor.sheet}
    </>
  )
}
