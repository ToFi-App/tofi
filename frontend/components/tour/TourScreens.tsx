import { useMemo } from 'react'
import { Text, useWindowDimensions, View } from 'react-native'
import { accountFallbackIcon } from '@/components/accounts/AccountRow'
import { HoldingDetail } from '@/components/accounts/HoldingDetail'
import { HoldingRows } from '@/components/accounts/HoldingRows'
import { InvestmentHistoryChart } from '@/components/accounts/InvestmentHistoryChart'
import { GroupStatus } from '@/components/groups/GroupSheet'
import { MonthCard, MonthTotals, TotalsRow } from '@/components/home/MonthCard'
import { AccountList } from '@/components/investments/PortfolioSummary'
import { BalanceHeadline } from '@/components/networth/BalanceHeadline'
import { GroupCard } from '@/components/networth/GroupCard'
import { DayGroupedTransactions } from '@/components/transactions/DayGroupedTransactions'
import { LinkedTransactions } from '@/components/transactions/LinkedTransactions'
import { TransactionSummary } from '@/components/transactions/TransactionSummary'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { STATUS_BAR } from '@/components/tour/TourPhone'
import { Arrives, useCountTo, useMoments } from '@/components/tour/motion'
import { ChartPageFade } from '@/components/widgets/ChartPageFade'
import { usePageTint } from '@/components/widgets/PageTint'
import { RidgeBackdrop } from '@/components/widgets/RidgeBackdrop'
import { Widget } from '@/components/widgets/Widget'
import { colors, flowColors, newTabsType, shadow } from '@/constants/theme'
import { useMonthHills } from '@/hooks/useMonthHills'
import { useTrendViewport } from '@/hooks/useTrendViewport'
import { bucketOf } from '@/lib/accounts/netWorthHistory'
import { dayOf, viewportBuckets, visiblePoints } from '@/lib/accounts/trendViewport'
import { summarizeGroup } from '@/lib/groups/groups'
import { cashFlowMarkers, fillCalendarDays, rangeGain } from '@/lib/investments/accountHistory'
import { TOUR_ACCOUNTS, TOUR_MONTH, TOUR_TODAY, tourSample } from '@/lib/tour/sample'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { monthDayActivity } from '@/lib/transactions/daySquares'
import { groupByDay } from '@/lib/transactions/groupByDay'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

export interface TourScreenProps {
  /** The page is the one on screen. */
  isPlaying: boolean
}

const nothing = () => {}

const CARD = 'mx-5 mb-3 rounded-xl bg-surface px-4'

/** The app's own list of days, each day a card that slides in when it's new. */
function Days({ items }: { items: FeedItem[] }) {
  const { categoryById } = tourSample()
  const categoryFor = (item: FeedItem) => {
    const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
    return { name: category?.name ?? 'Uncategorized', color: category?.color ?? colors.textMuted, icon: category?.icon ?? null }
  }
  const reimbursementCategoryNameFor = (item: FeedItem) =>
    item.reimbursementCategoryId ? (categoryById.get(item.reimbursementCategoryId)?.name ?? null) : null

  return groupByDay(items).map((day) => (
    <Arrives key={day.date}>
      <DayGroupedTransactions
        items={day.items}
        cardClassName={CARD}
        categoryFor={categoryFor}
        reimbursementCategoryNameFor={reimbursementCategoryNameFor}
        onItemPress={nothing}
      />
    </Arrives>
  ))
}

/** What came in, went out and is left, as the page's look has it. */
function Totals({ income, expenses }: { income: number; expenses: number }) {
  const { width } = useWindowDimensions()
  const shown = { income: useCountTo(income), expenses: useCountTo(expenses) }
  if (usePageTint() != null) {
    return (
      <View className="mx-5 mb-4">
        <Widget>
          <MonthTotals {...shown} width={width - 20 * 2 - 16 * 2} isMasked={false} />
        </Widget>
      </View>
    )
  }
  return (
    <View className="mx-5 mb-4 rounded-xl bg-surface px-5 py-3" style={shadow.sm}>
      <TotalsRow {...shown} />
    </View>
  )
}

const TODAY = Number(TOUR_TODAY.slice(8))
const DAY_TIMES = Array.from({ length: TODAY }, (_, i) => 500 + i * 110)

/** The month fills in a day at a time, each day taking the colors of what was bought. */
export function CalendarScreen({ isPlaying }: TourScreenProps) {
  const { feed, categoryById } = tourSample()
  const day = useMoments(isPlaying, DAY_TIMES)
  const month = useMemo(() => {
    const until = `${TOUR_TODAY.slice(0, 8)}${String(day).padStart(2, '0')}`
    const totals = aggregateMonth(feed.filter((item) => item.date <= until))
    return {
      ...totals,
      dayActivity: monthDayActivity(
        totals.spendByDay,
        totals.spendByDayCategory,
        (id) => (id ? categoryById.get(id)?.color : undefined) ?? colors.textMuted,
      ),
    }
  }, [feed, categoryById, day])
  const hills = useMonthHills(feed, TOUR_MONTH, 'spending', usePageTint() != null)
  const { height } = useWindowDimensions()
  const latest = useMemo(() => groupByDay(feed).slice(0, 3).flatMap((group) => group.items), [feed])

  return (
    <View className="pt-4">
      {hills ? (
        // The phone's whole screen, its status bar too.
        <View className="absolute left-0 right-0" style={{ top: -STATUS_BAR, height: height - STATUS_BAR }}>
          <RidgeBackdrop month={hills.month} previous={hills.previous} />
        </View>
      ) : null}
      <MonthCard
        month={TOUR_MONTH}
        spendByDay={month.spendByDay}
        dayActivity={month.dayActivity}
        totalIncome={month.totalIncome}
        totalExpense={month.totalExpense}
        todayKey={TOUR_TODAY}
        selectedDate={null}
        onDatePress={nothing}
        shadeMode="category"
        isMasked={false}
      />
      <Days items={latest} />
    </View>
  )
}

const LINK_TIMES = [1500, 2600, 3500]

/** Money moved between their own accounts stops counting as spending as ToFi links it. */
export function TransfersScreen({ isPlaying }: TourScreenProps) {
  const { feed, unlinkedFeed } = tourSample()
  const linked = useMoments(isPlaying, LINK_TIMES)
  const { items, totals } = useMemo(() => {
    const before = new Map(unlinkedFeed.map((item) => [item.id, item]))
    const isMove = (item: FeedItem) => item.transferSource === 'auto'
    // The card payment, then the savings, then the rest: a day at a time, newest first.
    const days = groupByDay(feed.filter(isMove)).map((group) => group.date)
    const isLinked = (item: FeedItem) => linked >= LINK_TIMES.length || days.indexOf(item.date) < linked
    const month = feed.map((item) => (isMove(item) && !isLinked(item) ? before.get(item.id)! : item))
    const shown = new Set(feed.filter(isMove).map((item) => item.id))
    return { items: month.filter((item) => shown.has(item.id)), totals: aggregateMonth(month) }
  }, [feed, unlinkedFeed, linked])

  return (
    <View className="pt-4">
      <Totals income={totals.totalIncome} expenses={totals.totalExpense} />
      <Days items={items} />
    </View>
  )
}

/** A sheet's top row, named in the redesign's typeface on its pages. */
function SheetTitle({ title }: { title: string }) {
  const isNew = usePageTint() != null
  return <SheetHeader title={title} onClose={nothing} titleStyle={isNew ? newTabsType.small : undefined} />
}

const PAYBACK_TIMES = [1300, 2400]

/** Friends pay back a dinner one at a time, and each payment comes off what was spent. */
export function PaybacksScreen({ isPlaying }: TourScreenProps) {
  const { feed, unpaidFeed } = tourSample()
  const paid = useMoments(isPlaying, PAYBACK_TIMES)
  const dinner = useMemo<FeedItem>(() => {
    const whole = feed.find((item) => item.reimbursedAmount !== null && item.links.length === PAYBACK_TIMES.length)!
    if (paid === 0) return unpaidFeed.find((item) => item.id === whole.id)!
    // Partly paid, the dinner knows only the payments that have come.
    const arrived = whole.links.slice(0, paid)
    return { ...whole, links: arrived, reimbursedAmount: arrived.reduce((sum, link) => sum + link.amount, 0) }
  }, [feed, unpaidFeed, paid])

  return (
    <View>
      <SheetTitle title={dinner.merchantName} />
      <TransactionSummary item={dinner} />
      {paid > 0 ? (
        <Arrives>
          <View className="mt-5 px-5">
            <LinkedTransactions item={dinner} onUnlink={nothing} onOpen={nothing} />
          </View>
        </Arrives>
      ) : null}
      <View className="mt-5">
        <Days items={[dinner]} />
      </View>
    </View>
  )
}

const TRIP_TIMES = [900, 1500, 2100, 2700]

/** A weekend away builds up in its own group: what it cost, then what friends sent back. */
export function GroupScreen({ isPlaying }: TourScreenProps) {
  const { trip, groupIdByItem, feedById } = tourSample()
  const passed = useMoments(isPlaying, TRIP_TIMES)
  const summary = useMemo(() => {
    const whole = summarizeGroup(trip, groupIdByItem, feedById)
    const dates = [...new Set(whole.items.map((item) => item.date))].sort().slice(0, passed + 1)
    const arrived = new Map([...groupIdByItem].filter(([id]) => dates.includes(feedById.get(id)?.date ?? '')))
    return summarizeGroup(trip, arrived, feedById)
  }, [trip, groupIdByItem, feedById, passed])

  return (
    <View>
      <SheetTitle title={trip.name} />
      <View className="mb-4">
        <GroupStatus resolved={summary.resolved} count={summary.items.length} />
      </View>
      <Totals income={summary.in} expenses={summary.out} />
      <Days items={summary.items} />
    </View>
  )
}

/** Its own component, so a running figure redraws only itself and not the chart under it. */
function Headline({ label, value, gain }: { label: string; value: number; gain: { gain: number; pct: number | null } | null }) {
  return (
    <BalanceHeadline
      label={label}
      value={useCountTo(value)}
      change={gain ? { amount: gain.gain, pct: gain.pct } : null}
      isMasked={false}
      isInstant
    />
  )
}

const PORTFOLIO_TIMES = [1700]
/** Where the charts' fill runs out on each page, for the redesign's fade under it. */
const PORTFOLIO_CHART_FOOT = 380
const TRADES_CHART_FOOT = 370

/** One account's line and value, then the second account joins and both become one. */
export function PortfolioScreen({ isPlaying }: TourScreenProps) {
  const { accounts, histories, combinedHistory, holdings, mergedHoldings, startDate, activity } = tourSample()
  const isNew = usePageTint() != null
  const joined = useMoments(isPlaying, PORTFOLIO_TIMES) > 0
  const shownIds = useMemo(() => (joined ? TOUR_ACCOUNTS : TOUR_ACCOUNTS.slice(0, 1)), [joined])
  const history = joined ? combinedHistory : histories[TOUR_ACCOUNTS[0]]
  const points = useMemo(
    () => fillCalendarDays(history).map((p) => ({ ...p, start: p.date, bucket: bucketOf(p.date, 'day') })),
    [history],
  )
  const { activeRange, viewport } = useTrendViewport({
    earliestDay: dayOf(startDate),
    todayDay: dayOf(TOUR_TODAY),
    yearStartDay: dayOf(`${TOUR_TODAY.slice(0, 4)}-01-01`),
    defaultRange: '1Y',
  })
  const visible = useMemo(() => visiblePoints(points, 'day', viewport), [points, viewport])
  const slots = useMemo(() => viewportBuckets(viewport, 'day'), [viewport])
  const line = useMemo(() => visible.map((p) => ({ value: p.value })), [visible])
  const gain = rangeGain(visible, visible[0].date)
  const markers = useMemo(() => {
    const dates = visible.map((p) => p.date)
    return shownIds.flatMap((id) => cashFlowMarkers(activity[id], dates)).map((flow) => ({ index: flow.index, color: colors.gain, radius: 3 }))
  }, [visible, shownIds, activity])
  const rows = accounts
    .filter((account) => shownIds.includes(account.account_id))
    .map((account) => ({
      accountId: account.account_id,
      name: account.name,
      logo: account.institutionLogo || null,
      icon: accountFallbackIcon('investment', account.itemId),
      value: account.balances?.current ?? 0,
      gain: rangeGain(histories[account.account_id], visible[0].date),
      holdings: holdings[account.account_id],
    }))

  return (
    <View className="pt-4">
      {isNew ? <ChartPageFade tint="up" y={PORTFOLIO_CHART_FOOT} /> : null}
      <Headline label={joined ? 'All investments' : rows[0].name} value={visible[visible.length - 1].value} gain={gain} />
      <View className="mt-6">
        <InvestmentHistoryChart
          history={{ points: history, flat: { count: 0, value: 0 }, incomplete: false }}
          points={line}
          slots={visible}
          granularity="day"
          slotStart={slots.first}
          slotCount={slots.count}
          baseline={visible[0].value}
          isUp={(gain?.gain ?? 0) >= 0}
          selectedIndex={null}
          onSelect={nothing}
          onZoomStart={nothing}
          onZoomEnd={nothing}
          onZoom={nothing}
          activeRange={activeRange}
          onRangeChange={nothing}
          isLoading={false}
          isRateLimited={false}
          tradesUnavailable={false}
          notes={[]}
          isMasked={false}
          markers={markers}
        />
      </View>
      <View className="mt-4 gap-4 px-5">
        <AccountList rows={rows} isMasked={false} onOpenHolding={nothing} onOpenAccount={nothing} />
        {joined ? (
          <Arrives>
            <GroupCard icon="list" color={flowColors.invested} title="Positions">
              <HoldingRows holdings={mergedHoldings} isMasked={false} onOpen={nothing} />
            </GroupCard>
          </Arrives>
        ) : null}
      </View>
    </View>
  )
}

/** Which of the chart's trades is being read as each moment passes; the last lets go. */
const READ_TRADES = [0, 2, 3, 4]
const READ_TIMES = [1500, 2700, 3900, 5100, 6500]

/** A position's price with every buy and sell marked on it, read out one after another. */
export function TradesScreen({ isPlaying }: TourScreenProps) {
  const { traded, startDate } = tourSample()
  const passed = useMoments(isPlaying, READ_TIMES)
  const isNew = usePageTint() != null

  return (
    <View className="px-5 pt-3">
      {isNew ? <ChartPageFade tint="up" y={TRADES_CHART_FOOT} /> : null}
      <Text className={isNew ? 'text-textPrimary' : 'font-display text-lg text-textPrimary'} style={isNew ? newTabsType.small : undefined}>
        {traded.holding.ticker}
      </Text>
      <HoldingDetail
        holding={traded.holding}
        inputs={traded.inputs}
        earliest={startDate}
        today={TOUR_TODAY}
        isMasked={false}
        trades="ready"
        isSeveral={false}
        portfolioShare={traded.share}
        defaultRange="1Y"
        readTrade={READ_TRADES[passed - 1] ?? null}
      />
    </View>
  )
}
