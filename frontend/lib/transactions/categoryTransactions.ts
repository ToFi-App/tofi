import type { FeedItem } from './resolveFeed'
import { hasReimbursementSurplus } from './totals'
import { UNCATEGORIZED_ID } from './visualizationData'

export type CategoryMode = 'expense' | 'income'

/** The rows behind one category's month, as spending or as income, newest first. */
export function categoryTransactions(monthFeed: FeedItem[], categoryId: string, mode: CategoryMode): FeedItem[] {
  const isUncategorized = categoryId === UNCATEGORIZED_ID
  return monthFeed
    .filter((item) => {
      // A reimbursement's income leg keeps its place in the list, under the expense it paid
      // back — that netting is the reason the expense above it reads lower than the charge, and
      // dropping the row left it unexplained. It adds nothing to the totals (the day header
      // filters on countsTowardTotals), and it's matched on the expense's category rather than
      // its own, which is where the money it offsets sits.
      if (item.isReimbursementIncome && mode === 'expense') {
        // A split income shows under every category it paid back into.
        return isUncategorized ? item.reimbursementCategoryId === null : item.reimbursementCategoryIds.includes(categoryId)
      }
      // In income mode only a surplus belongs — the part beyond the expense, which is income
      // under the leg's own category and falls through to the ordinary check below.
      if (item.isReimbursementIncome && !hasReimbursementSurplus(item)) return false
      if (isUncategorized ? item.categoryId !== null : item.categoryId !== categoryId) return false
      const net = item.netAmount ?? item.amount
      // An expense paid back in full nets to zero but stays listed: its reimbursement is listed
      // above, and without the charge beside it that row would explain nothing. It still adds
      // nothing to the day header, which counts the net.
      if (mode === 'expense') return net > 0 || (item.reimbursedAmount != null && item.amount > 0)
      return net < 0
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1))
}

/** A category picked on Home, as one id for the address: "expense-<category id>". */
export function categorySelectionId(mode: CategoryMode, categoryId: string): string {
  return `${mode}-${categoryId}`
}

export function parseCategorySelection(id: string): { mode: CategoryMode; categoryId: string } | null {
  const match = /^(expense|income)-(.+)$/.exec(id)
  return match ? { mode: match[1] as CategoryMode, categoryId: match[2] } : null
}

/** What was spent on each day of the month up to `lastDay`, first day first. */
export function dailyExpense(items: FeedItem[], lastDay: number, expenseOf: (items: FeedItem[]) => number): number[] {
  const byDay = new Map<number, FeedItem[]>()
  for (const item of items) {
    const day = Number(item.date.slice(8, 10))
    byDay.set(day, [...(byDay.get(day) ?? []), item])
  }
  return Array.from({ length: lastDay }, (_, i) => Math.max(0, expenseOf(byDay.get(i + 1) ?? [])))
}
