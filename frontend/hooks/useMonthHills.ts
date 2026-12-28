import { useMemo } from 'react'
import { dailyIncome, dailySpend } from '@/lib/budgets/monthComparison'
import { currentMonth, filterByMonth, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

/** What the hills behind a month are drawn from (HillsBackdrop): its days, and those of the two months before it. */
export interface MonthHills {
  month: number[]
  previous: number[]
  earlier: number[]
}

/** The hills for a month's spending or its income; null while they aren't wanted, so nothing is added up for them. */
export function useMonthHills(feed: FeedItem[], month: YearMonth, of: 'spending' | 'income', isShown: boolean): MonthHills | null {
  return useMemo(() => {
    if (!isShown) return null
    const today = new Date()
    const daily = of === 'income' ? dailyIncome : dailySpend
    const daysOf = (target: YearMonth) => {
      const amounts = daily(filterByMonth(feed, target), target, today).map((d) => d.amount)
      // The rest of a month still running is level ground, so every range spans a whole month.
      return Array.from({ length: new Date(target.year, target.month, 0).getDate() }, (_, i) => amounts[i] ?? 0)
    }
    const previous = shiftMonth(month, -1)
    return { month: daysOf(month), previous: daysOf(previous), earlier: daysOf(shiftMonth(previous, -1)) }
  }, [feed, month, of, isShown])
}

/** How many months stand behind Net Worth. */
export const MONTHS_BEHIND = 6

/** Spending on each day of the last `count` months, oldest first and this month last: the ridges of LookoutBackdrop. */
export function useMonthsBehind(feed: FeedItem[], count: number, isShown: boolean): number[][] {
  return useMemo(() => {
    if (!isShown) return []
    const today = new Date()
    const months: number[][] = []
    let month = currentMonth()
    for (let i = 0; i < count; i++) {
      const amounts = dailySpend(filterByMonth(feed, month), month, today).map((d) => d.amount)
      // Level ground for days still to come, as in useMonthHills.
      months.unshift(Array.from({ length: new Date(month.year, month.month, 0).getDate() }, (_, d) => amounts[d] ?? 0))
      month = shiftMonth(month, -1)
    }
    return months
  }, [feed, count, isShown])
}
