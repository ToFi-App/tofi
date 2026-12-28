import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedRef, useSharedValue } from 'react-native-reanimated'
import { useCollapseOnScroll } from '@/hooks/useCollapseOnScroll'
import { useLazyScopeOnScroll } from '@/hooks/useLazyScopeOnScroll'
import { CALENDAR_BAR_HEIGHT, CollapsedCalendarBar } from '@/components/home/CollapsedCalendarBar'
import type { DayOffset } from '@/lib/transactions/dayStrip'
import { RidgeBackdrop } from '@/components/widgets/RidgeBackdrop'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors } from '@/constants/theme'
import { useIdleSteps } from '@/hooks/useIdleSteps'
import { useMonthHills } from '@/hooks/useMonthHills'
import { useMonthViews } from '@/hooks/useMonthViews'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { useAccounts } from '@/hooks/useAccounts'
import { useTransfers } from '@/hooks/useTransfers'
import { daysOf } from '@/components/home/MonthCard'
import { MonthPage } from '@/components/home/MonthPage'
import { useMonthSwipe } from '@/components/home/useMonthSwipe'
import { useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { TransferSuggestionsSheet } from '@/components/transfers/TransferSuggestionsSheet'
import { useTransferDismissals } from '@/hooks/useTransferDismissals'
import { LazyImageScope, useLazyScope } from '@/components/ui/LazyImage'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadErrorBanner } from '@/components/ui/LoadErrorBanner'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useCalendarShade } from '@/hooks/useCalendarShade'
import { type YearMonth } from '@/lib/transactions/filterByMonth'
import { monthAt, monthsReady, READY_STEPS } from '@/lib/transactions/monthPages'
import { toDateKey } from '@/lib/dates/dateKey'
import type { TransferSuggestion } from '@/hooks/useTransactionFeed'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { useSubcategories } from '@/hooks/useSubcategories'
import {
  activeFilterCount,
  latestMonth,
  matchingMonths,
  monthKey,
  type CalendarFilter,
} from '@/lib/transactions/calendarFilter'
import { CalendarFilterSheet } from '@/components/transactions/CalendarFilterSheet'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { summarizeGroup } from '@/lib/groups/groups'
import type { RowGroup } from '@/components/transactions/DayGroupedTransactions'

type TransactionFeedState = ReturnType<typeof useTransactionFeed>

interface MonthCalendarProps {
  month: YearMonth
  selectedAccountId: string | null
  onMonthChange: (month: YearMonth) => void
  /**
   * The screen's top bar, scrolled with the calendar so the screen reads as one page. Given the
   * months the filter matches while one is on, for its month picker to limit itself to.
   */
  renderHeader: (availableMonths?: Set<string>) => ReactNode
  /** Narrows the month to matching rows — the list, the day shading and the totals alike. */
  filter: CalendarFilter
  onFilterChange: (filter: CalendarFilter) => void
  /** The filter sheet, opened from the header's filter button. */
  filterSheetOpen: boolean
  onFilterSheetClose: () => void
  /** The filter button, shown again on the bar the calendar collapses into. */
  filterButton: ReactNode
  /** Opens a group's sheet: from the Groups card, or a row's group pill. */
  onOpenGroup: (groupId: string) => void
}

function MonthCalendarContent({
  feedState,
  month,
  selectedAccountId,
  onMonthChange,
  renderHeader,
  filter,
  onFilterChange,
  filterSheetOpen,
  onFilterSheetClose,
  filterButton,
  onOpenGroup,
}: MonthCalendarProps & { feedState: TransactionFeedState }) {
  const [suggestionsSheetOpen, setSuggestionsSheetOpen] = useState(false)
  // Only for the suggestion actions below; the edit sheets report their own failures.
  const [suggestionError, setSuggestionError] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const scrollRef = useAnimatedRef<Animated.ScrollView>()
  const sectionOffsets = useRef(new Map<string, { y: number; height: number }>())
  // The same offsets, for the collapsed bar to follow the scroll by on the UI thread.
  const dayOffsets = useSharedValue<DayOffset[]>([])
  const viewportHeight = useSharedValue(0)
  const contentHeight = useSharedValue(0)
  // The month on screen and its days; the months beside it report theirs as well.
  const shownIndex = useRef(0)
  const shownDates = useRef<Set<string>>(new Set())
  // The month asked to draw all its rows at once, and the day to go to when it has.
  const [allRowsFor, setAllRowsFor] = useState<number | null>(null)
  const pendingDate = useRef<string | null>(null)
  const publishing = useRef(false)
  // Once for all the days laid out together, rather than once for each.
  const publishOffsets = useCallback(() => {
    if (publishing.current) return
    publishing.current = true
    queueMicrotask(() => {
      publishing.current = false
      dayOffsets.value = [...sectionOffsets.current]
        .filter(([date]) => shownDates.current.has(date))
        .map(([date, { y, height }]) => ({ date, y, height }))
    })
  }, [dayOffsets])

  // Scrolled past the calendar card, the grid gives way to a bar of the month's days pinned at the
  // top (CollapsedCalendarBar), as Home's top section gives way to its month bar. The card's bottom
  // edge, less the bar's height, is where that happens.
  // The card sits inside the row of months, so its edge is measured from the row's top. Each month's is kept: they
  // run to four, five or six weeks, and one swiped to has been measured already.
  const [monthLayerTop, setMonthLayerTop] = useState(0)
  const [cardEnds, setCardEnds] = useState<Record<number, number>>({})
  const recordCardEnd = useCallback(
    (index: number, y: number) => setCardEnds((ends) => (ends[index] === y ? ends : { ...ends, [index]: y })),
    [],
  )
  const { gesture: monthSwipe, rowStyle, place, width } = useMonthSwipe(month, onMonthChange)
  const calendarBottom = cardEnds[place.index] ?? (place.from != null ? cardEnds[place.from] : undefined) ?? 0
  const collapseAt = Math.max(0, monthLayerTop + calendarBottom - CALENDAR_BAR_HEIGHT)
  const { scrollY, onScroll, barStyle, isCollapsed } = useCollapseOnScroll(collapseAt)
  const lazyImages = useLazyScope()
  useLazyScopeOnScroll(lazyImages, scrollY)

  const { feed, categoryById, transferSuggestions, pendingTransferPreviews, isLoading, refresh } = feedState
  const refreshControl = usePullToRefresh(refresh)
  // Only the two callbacks a list needs, and both are stable — so none of the edit sheets' state
  // reaches this component, and opening one no longer re-renders the month behind it.
  const { openTransaction } = useTransactionEditorActions()
  const transferDismissals = useTransferDismissals()
  const accounts = useAccounts()
  const transfers = useTransfers()
  const subcategories = useSubcategories()
  const { isMasked } = useAmountsMasked()
  const [shadeMode] = useCalendarShade()

  const accountFilteredFeed = useMemo(
    () => (selectedAccountId ? feed.filter((item) => item.accountId === selectedAccountId) : feed),
    [feed, selectedAccountId],
  )
  // Swiped sideways anywhere on the page, the month turns to the one before or after; everything under the header slides
  // with it, while the header stays and its month pill updates. The months either side are built ahead, a step at a time
  // once the app is idle, so a swipe has only to move them.
  const step = useIdleSteps(place.index, READY_STEPS)
  const months = monthsReady(place, step)
  const viewOf = useMonthViews(accountFilteredFeed, filter, categoryById)
  // An edit or a refresh reaches the month on screen first and the ones out of sight after it.
  const laterViewOf = useDeferredValue(viewOf)
  const shown = viewOf(place.index)
  // Behind the redesigned page: Home's hills at midday, behind the month's card.
  const hills = useMonthHills(accountFilteredFeed, month, 'spending', usePageTint() != null)

  // Groups are a way to view transactions together and nothing more: a grouped row stays on its own
  // day and counts like any other (docs/transaction-groups.md).
  const transactionGroups = useTransactionGroups()
  // Whole-group figures, from the whole feed: a trip's card shows the trip, not this month's slice
  // of it or one account's.
  const activeGroupSummaries = useMemo(
    () =>
      transactionGroups.groups
        .filter((group) => group.resolvedAt === null)
        .map((group) => summarizeGroup(group, transactionGroups.groupIdByItem, transactionGroups.feedById)),
    [transactionGroups.groups, transactionGroups.groupIdByItem, transactionGroups.feedById],
  )
  // The pill on a grouped row, active or resolved. Stable while groups don't change, so the list memo holds.
  const groupFor = useCallback(
    (item: FeedItem): RowGroup | null => {
      const groupId = transactionGroups.groupIdByItem.get(item.id)
      const group = groupId ? transactionGroups.groupById.get(groupId) : undefined
      return group ? { id: group.id, name: group.name, color: group.color } : null
    },
    [transactionGroups.groupIdByItem, transactionGroups.groupById],
  )
  const isFiltered = activeFilterCount(filter) > 0
  // The filter isn't tied to a month: these are the months worth stepping to with it on.
  const availableMonths = useMemo(
    () => (isFiltered ? matchingMonths(accountFilteredFeed, filter) : undefined),
    [isFiltered, accountFilteredFeed, filter],
  )

  // Applying a filter the month on screen has nothing for lands on the latest month that does,
  // rather than on an empty calendar. One that matches nowhere stays put, and says so below.
  const applyFilter = useCallback(
    (next: CalendarFilter) => {
      onFilterChange(next)
      if (activeFilterCount(next) === 0) return
      const months = matchingMonths(accountFilteredFeed, next)
      if (months.has(monthKey(month))) return
      const latest = latestMonth(months)
      if (latest) onMonthChange(latest)
    },
    [onFilterChange, onMonthChange, accountFilteredFeed, month],
  )

  useEffect(() => {
    shownIndex.current = place.index
    shownDates.current = shown.datesWithRows
    publishOffsets()
  }, [place.index, shown, publishOffsets])

  useEffect(() => {
    setSelectedDate(null)
    pendingDate.current = null
  }, [month])

  const scrollToDay = useCallback(
    // Below the bar, which is showing by the time the list is reached.
    (y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - CALENDAR_BAR_HEIGHT - 8), animated: true }),
    [scrollRef],
  )
  // Never changes identity, or turning a month would draw every day of all three again.
  const handleDatePress = useCallback(
    (dateKey: string) => {
      setSelectedDate(dateKey)
      const y = sectionOffsets.current.get(dateKey)?.y
      if (y != null) return scrollToDay(y)
      if (!shownDates.current.has(dateKey)) return
      pendingDate.current = dateKey
      setAllRowsFor(shownIndex.current)
    },
    [scrollToDay],
  )
  const openSuggestions = useCallback(() => setSuggestionsSheetOpen(true), [])

  const expandCalendar = useCallback(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), [scrollRef])

  const todayKey = toDateKey(new Date())
  const emptyLabel = !isFiltered
    ? 'No transactions this month'
    : availableMonths?.size
      ? 'No matching transactions this month'
      : 'No transactions match these filters'

  // Hoisted out of the JSX so DayGroupedTransactions' memo actually holds. Inline arrows here gave
  // it three fresh props on every render of this screen — including the ten a single sheet round
  // trip produces — which re-rendered the entire month's rows behind the sheet.
  const categoryFor = useCallback(
    (item: FeedItem) => {
      const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
      return {
        name: category?.name ?? 'Uncategorized',
        color: category?.color ?? colors.textMuted,
        icon: category?.icon ?? null,
      }
    },
    [categoryById],
  )
  const reimbursementCategoryNameFor = useCallback(
    (item: FeedItem) => (item.reimbursementCategoryId ? (categoryById.get(item.reimbursementCategoryId)?.name ?? null) : null),
    [categoryById],
  )
  // Only refs and a shared value, so this never needs to change identity.
  const recordDayOffset = useCallback(
    (date: string, y: number, height: number) => {
      sectionOffsets.current.set(date, { y, height })
      publishOffsets()
      if (pendingDate.current !== date) return
      pendingDate.current = null
      scrollToDay(y)
    },
    [publishOffsets, scrollToDay],
  )

  // The collapsed bar's days, as many again as the calendar's own, are out of sight while the calendar shows: they turn to
  // the new month a step after it, or at once if the bar is what's showing.
  const [stripIndex, setStripIndex] = useState<number | null>(null)
  if (stripIndex !== place.index && (isCollapsed || step >= 2)) setStripIndex(place.index)
  const strip = stripIndex == null ? null : viewOf(stripIndex)
  const stripDays = useMemo(() => (stripIndex == null ? [] : daysOf(monthAt(stripIndex))), [stripIndex])

  // Suggestion legs are always Plaid-sourced (detection eligibility), so the plaid id
  // fields are correct on both sides. Confirming creates a normal manual-source transfer —
  // the user vouched for it, exactly as if they'd built it in the TransferSheet.
  async function handleConfirmSuggestion(suggestion: TransferSuggestion) {
    try {
      await transfers.create({
        kind: suggestion.kind,
        expensePlaidTransactionId: suggestion.expense.id,
        expenseManualTransactionId: null,
        incomePlaidTransactionId: suggestion.income.id,
        incomeManualTransactionId: null,
        amount: suggestion.amount.toFixed(2),
        note: null,
      })
    } catch (err) {
      setSuggestionError(err instanceof Error ? err.message : 'Could not link this transfer. Try again.')
    }
  }

  async function handleDismissSuggestion(suggestion: TransferSuggestion) {
    try {
      await transferDismissals.create({ expensePlaidTransactionId: suggestion.expense.id })
    } catch (err) {
      setSuggestionError(err instanceof Error ? err.message : 'Could not dismiss this suggestion. Try again.')
    }
  }

  if (isLoading) return null

  return (
    <>
      {/* Its own box, so the bar's top edge is this view's, under the safe area — not the safe area
          view's, whose padding it would otherwise sit inside. */}
      <View style={{ flex: 1 }}>
        {/* Still, with the page scrolling over it. */}
        {hills ? <RidgeBackdrop month={hills.month} previous={hills.previous} /> : null}
        {/* The swipe wraps the scroll view alone: the collapsed bar beside it scrolls its days
            sideways, and keeps that drag for itself. */}
        <GestureDetector gesture={monthSwipe}>
          <View style={{ flex: 1 }}>
            <LazyImageScope scope={lazyImages}>
            <Animated.ScrollView
              ref={scrollRef}
              onScroll={onScroll}
              scrollEventThrottle={16}
              onLayout={(event) => {
                viewportHeight.value = event.nativeEvent.layout.height
              }}
              onContentSizeChange={(_, height) => {
                contentHeight.value = height
                lazyImages.checkAll()
              }}
              contentInsetAdjustmentBehavior="automatic"
              contentContainerStyle={{ paddingBottom: 40 }}
              refreshControl={refreshControl}
              // Settles fully open or fully collapsed near the top, as Home does; free below that.
              snapToOffsets={collapseAt > 0 ? [0, collapseAt] : undefined}
              snapToEnd={false}
            >
              <View className="gap-5 px-5 pb-4 pt-4">
                {renderHeader(availableMonths)}
                <LoadErrorBanner message="Something went wrong loading your transactions." />
                {suggestionError ? <ErrorBanner message={suggestionError} onDismiss={() => setSuggestionError(null)} /> : null}
              </View>

              {/* The months themselves — calendar, banners, groups and days — in a row the swipe slides. */}
              <Animated.View style={rowStyle} onLayout={(event) => setMonthLayerTop(event.nativeEvent.layout.y)}>
                {months.map((index) => {
                  const isCurrent = index === place.index
                  return (
                    <MonthPage
                      key={index}
                      index={index}
                      slot={place.slot + index - place.index}
                      width={width}
                      isCurrent={isCurrent}
                      view={isCurrent ? shown : laterViewOf(index)}
                      showsAllRows={allRowsFor === index}
                      selectedDate={isCurrent ? selectedDate : null}
                      todayKey={todayKey}
                      shadeMode={shadeMode}
                      isMasked={isMasked}
                      emptyLabel={emptyLabel}
                      suggestionCount={transferSuggestions.length + pendingTransferPreviews.length}
                      onOpenSuggestions={openSuggestions}
                      groupSummaries={activeGroupSummaries}
                      onOpenGroup={onOpenGroup}
                      onDatePress={handleDatePress}
                      onCardEnd={recordCardEnd}
                      categoryFor={categoryFor}
                      reimbursementCategoryNameFor={reimbursementCategoryNameFor}
                      onItemPress={openTransaction}
                      onDayLayout={recordDayOffset}
                      groupFor={groupFor}
                    />
                  )
                })}
              </Animated.View>
              <TabBarSpacer />
            </Animated.ScrollView>
            </LazyImageScope>
          </View>
        </GestureDetector>

        <CollapsedCalendarBar
          month={month}
          days={stripDays}
          dayActivity={strip?.dayActivity ?? shown.dayActivity}
          shadeMode={shadeMode}
          datesWithRows={strip?.datesWithRows ?? shown.datesWithRows}
          todayKey={todayKey}
          scrollY={scrollY}
          dayOffsets={dayOffsets}
          viewportHeight={viewportHeight}
          contentHeight={contentHeight}
          collapseAt={collapseAt}
          onDayPress={handleDatePress}
          onExpand={expandCalendar}
          filterButton={filterButton}
          isInteractive={isCollapsed}
          style={barStyle}
        />
      </View>

      <TransferSuggestionsSheet
        visible={suggestionsSheetOpen}
        suggestions={transferSuggestions}
        pendingPreviews={pendingTransferPreviews}
        accounts={accounts.data ?? []}
        onClose={() => setSuggestionsSheetOpen(false)}
        onConfirm={handleConfirmSuggestion}
        onDismiss={handleDismissSuggestion}
      />

      <CalendarFilterSheet
        visible={filterSheetOpen}
        onClose={onFilterSheetClose}
        filter={filter}
        onApply={applyFilter}
        feed={accountFilteredFeed}
        categoryById={categoryById}
        subcategories={subcategories.data ?? []}
      />
    </>
  )
}

/**
 * Home's calendar view: the month as days, each shaded by what it spent, over the day-by-day list a
 * tapped day scrolls to.
 *
 * Thin on purpose. It owns the feed query and nothing else, so the provider's state changes stop
 * here: the content element below is created by this render and is unchanged by reference when the
 * provider re-renders for a sheet, which is what lets React skip the whole calendar.
 */
export function MonthCalendar(props: MonthCalendarProps) {
  const feedState = useTransactionFeed()
  // The editor is mounted once in the tabs layout; see AuthedShell there for why it cannot live
  // inside a sheet or a screen.
  return <MonthCalendarContent feedState={feedState} {...props} />
}
