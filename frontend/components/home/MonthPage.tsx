import { memo, startTransition, useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { GroupsCard } from '@/components/groups/GroupsCard'
import { MonthCard } from '@/components/home/MonthCard'
import { DayGroupedTransactions, type RowCategory, type RowGroup } from '@/components/transactions/DayGroupedTransactions'
import { TransferSuggestionsBanner } from '@/components/transfers/TransferSuggestionsSheet'
import type { MonthView } from '@/hooks/useMonthViews'
import { groupShowsInMonth, type GroupSummary } from '@/lib/groups/groups'
import { monthKey } from '@/lib/transactions/calendarFilter'
import type { CalendarShade } from '@/lib/transactions/daySquares'
import { monthAt } from '@/lib/transactions/monthPages'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { whenIdle } from '@/lib/ui/whenIdle'

/** Rows a page starts with, enough to reach the bottom of the screen under the month, and how many more come at a time. */
const FIRST_ROWS = 8
const MORE_ROWS = 10

interface MonthPageProps {
  /** Which month (monthIndex), and its place in the row of them. */
  index: number
  slot: number
  width: number
  /** On screen, rather than ready beside the one that is. */
  isCurrent: boolean
  view: MonthView
  /** Draws every row now, for a tapped day whose rows haven't come yet. */
  showsAllRows: boolean
  selectedDate: string | null
  todayKey: string
  shadeMode: CalendarShade
  isMasked: boolean
  /** Said in place of the rows of a month without any. */
  emptyLabel: string
  suggestionCount: number
  onOpenSuggestions: () => void
  groupSummaries: GroupSummary[]
  onOpenGroup: (groupId: string) => void
  onDatePress: (dateKey: string) => void
  /** Where the month's card ends, down the page. */
  onCardEnd: (index: number, y: number) => void
  categoryFor: (item: FeedItem) => RowCategory
  reimbursementCategoryNameFor: (item: FeedItem) => string | null
  onItemPress: (item: FeedItem) => void
  onDayLayout: (date: string, y: number, height: number) => void
  groupFor: (item: FeedItem) => RowGroup | null
}

/**
 * One month of the Calendar: its card, banners, groups and days. The month on screen gives the page its height; the ones
 * beside it stand to its left and right, out of sight until a swipe brings one in.
 *
 * Rows are most of what a month costs to draw. A page starts with a screenful, which is all a waiting month needs, and the
 * one on screen fills in the rest a few at a time while the app is idle.
 */
export const MonthPage = memo(function MonthPage({
  index,
  slot,
  width,
  isCurrent,
  view,
  showsAllRows,
  selectedDate,
  todayKey,
  shadeMode,
  isMasked,
  emptyLabel,
  suggestionCount,
  onOpenSuggestions,
  groupSummaries,
  onOpenGroup,
  onDatePress,
  onCardEnd,
  categoryFor,
  reimbursementCategoryNameFor,
  onItemPress,
  onDayLayout,
  groupFor,
}: MonthPageProps) {
  const month = useMemo(() => monthAt(index), [index])
  // Months before a group began don't show it.
  const summaries = useMemo(() => groupSummaries.filter((summary) => groupShowsInMonth(summary, monthKey(month))), [groupSummaries, month])

  const [rows, setRows] = useState(FIRST_ROWS)
  const isFilling = isCurrent && !showsAllRows && rows < view.items.length
  useEffect(() => {
    if (!isFilling) return
    return whenIdle(() => startTransition(() => setRows((shown) => shown + MORE_ROWS)))
  }, [isFilling, rows])

  return (
    <View
      style={{ position: isCurrent ? 'relative' : 'absolute', top: 0, left: slot * width, width }}
      pointerEvents={isCurrent ? 'auto' : 'none'}
      accessibilityElementsHidden={!isCurrent}
      importantForAccessibility={isCurrent ? 'auto' : 'no-hide-descendants'}
    >
      {/* Calendar — a card like the day cards below it, lifted by the same shadow so it holds its
          own on a white page. */}
      <MonthCard
        month={month}
        spendByDay={view.spendByDay}
        dayActivity={view.dayActivity}
        totalIncome={view.totalIncome}
        totalExpense={view.totalExpense}
        todayKey={todayKey}
        selectedDate={selectedDate}
        onDatePress={onDatePress}
        shadeMode={shadeMode}
        isMasked={isMasked}
        cardKey={index}
        onCardEnd={onCardEnd}
      />

      {suggestionCount > 0 ? (
        <View className="mx-5 mb-4">
          <TransferSuggestionsBanner count={suggestionCount} onPress={onOpenSuggestions} />
        </View>
      ) : null}

      <GroupsCard summaries={summaries} onOpen={onOpenGroup} />

      {/* Transaction list grouped by date */}
      {view.items.length === 0 ? (
        <View className="px-5 py-8">
          <Text className="text-center font-sans text-sm text-textSecondary">{emptyLabel}</Text>
        </View>
      ) : (
        <DayGroupedTransactions
          items={view.items}
          maxRows={showsAllRows ? undefined : rows}
          cardClassName="mx-5 mb-3 rounded-xl bg-surface px-4"
          categoryFor={categoryFor}
          reimbursementCategoryNameFor={reimbursementCategoryNameFor}
          onItemPress={onItemPress}
          onDayLayout={onDayLayout}
          groupFor={groupFor}
          onGroupPress={onOpenGroup}
        />
      )}
    </View>
  )
})
