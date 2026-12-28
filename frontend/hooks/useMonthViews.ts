import { useMemo } from 'react'
import { colors } from '@/constants/theme'
import { aggregateMonth, type MonthAggregate } from '@/lib/transactions/aggregateMonth'
import { applyCalendarFilter, type CalendarFilter } from '@/lib/transactions/calendarFilter'
import { monthDayActivity, type DayActivity } from '@/lib/transactions/daySquares'
import { filterByMonth } from '@/lib/transactions/filterByMonth'
import { monthAt } from '@/lib/transactions/monthPages'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'

/** What Calendar draws a month from. */
export interface MonthView extends Pick<MonthAggregate, 'spendByDay' | 'totalExpense' | 'totalIncome'> {
  /** The month's rows, with the filter on. */
  items: FeedItem[]
  /** Each day's category mix and shade. */
  dayActivity: Map<string, DayActivity>
  datesWithRows: Set<string>
}

/**
 * Works out any month by its index (monthIndex), once each until the transactions or the filter change: the page on
 * screen, the ones ready beside it and the day strip all read the same answer.
 */
export function useMonthViews(feed: FeedItem[], filter: CalendarFilter, categoryById: Map<string, Category>): (index: number) => MonthView {
  return useMemo(() => {
    const views = new Map<number, MonthView>()
    return (index) => {
      const known = views.get(index)
      if (known) return known
      // After the month, before aggregation: a filter narrows what the days and totals add up, but
      // aggregateMonth still decides what counts among the rows it's given.
      const items = applyCalendarFilter(filterByMonth(feed, monthAt(index)), filter)
      const { spendByDay, spendByDayCategory, totalExpense, totalIncome } = aggregateMonth(items)
      const view: MonthView = {
        items,
        spendByDay,
        totalExpense,
        totalIncome,
        dayActivity: monthDayActivity(
          spendByDay,
          spendByDayCategory,
          (id) => (id ? categoryById.get(id)?.color : undefined) ?? colors.textMuted,
        ),
        datesWithRows: new Set(items.map((item) => item.date)),
      }
      views.set(index, view)
      return view
    }
  }, [feed, filter, categoryById])
}
