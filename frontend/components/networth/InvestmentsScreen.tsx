import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { borderRadius, colors, flowColors, newTabs, pageBackdrop, shadow } from '@/constants/theme'
import { ChartPageFade } from '@/components/widgets/ChartPageFade'
import { PageTintContext, usePageTint } from '@/components/widgets/PageTint'
import { useNewTabs } from '@/lib/featureFlags/newTabs'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useHoldings } from '@/hooks/useHoldings'
import { useInvestmentScope } from '@/hooks/useInvestmentScope'
import { useNetWorthScope } from '@/hooks/useNetWorthScope'
import { useInvestmentAccountFilter } from '@/hooks/useInvestmentAccountFilter'
import { useTrendViewport } from '@/hooks/useTrendViewport'
import { HoldingRows, type HoldingChange } from '@/components/accounts/HoldingRows'
import { accountFallbackIcon } from '@/components/accounts/AccountRow'
import { SecurityMark } from '@/components/accounts/SecurityMark'
import { AccountList, AssetAllocation, type AccountSummaryRow } from '@/components/investments/PortfolioSummary'
import { FreshnessInfo } from '@/components/investments/FreshnessInfo'
import { InvestmentHistoryChart } from '@/components/accounts/InvestmentHistoryChart'
import { HoldingsHeatMap } from '@/components/accounts/HoldingsHeatMap'
import { ViewLiveScope } from '@/components/networth/ViewLiveScope'
import { useScrollPosition } from '@/hooks/useScrollPosition'
import { LazyImageScope, useLazyScope } from '@/components/ui/LazyImage'
import { AccountsFilterDropdown } from '@/components/ui/AccountsFilterDropdown'
import { EmptyPreview } from '@/components/emptyStates/EmptyPreview'
import { BalanceOutline } from '@/components/emptyStates/outlines'
import { IconSwitch, type IconSwitchOption } from '@/components/ui/IconSwitch'
import { NetWorthHeader } from '@/components/networth/NetWorthHeader'
import { BalanceHeadline } from '@/components/networth/BalanceHeadline'
import { ChangeLabel } from '@/components/networth/ChangeLabel'
import { SectionTitle } from '@/components/networth/ListCard'
import { ScrollingText } from '@/components/ui/ScrollingText'
import { GroupCard } from '@/components/networth/GroupCard'
import { ShowAllRow } from '@/components/ui/ShowAllRow'
import { RANGE_LABELS } from '@/components/networth/RangeTabs'
import { DayGroupHeader } from '@/components/transactions/DayGroupHeader'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import {
  useTransactionEditorActions,
} from '@/components/transactions/TransactionEditorProvider'
import { assetClass, formatGainPct, holdingLabel, holdingsPricedAsOf, monogramText } from '@/lib/accounts/holdings'
import { investmentHeadlineGain, netPrincipal } from '@/lib/accounts/principal'
import { bucketOf, type Granularity, type TrendRange } from '@/lib/accounts/netWorthHistory'
import { dayOf, viewportBuckets, visiblePoints } from '@/lib/accounts/trendViewport'
import { cashFlowMarkers, fillCalendarDays, rangeGain, windowReading } from '@/lib/investments/accountHistory'
import { useSubscription } from '@/hooks/useSubscription'
import { holdingRangeChange, poolRangeChanges, type RangeChange } from '@/lib/investments/portfolio'
import { chartOmissionNote, holdingsMessage, tradesNote } from '@/lib/investments/availability'
import { securityLogoUrl } from '@/lib/investments/securityLogo'
import { markerRadius } from '@/lib/charts/markers'
import { formatAmount, formatMaskableAmount } from '@/lib/format/money'
import { groupByDay } from '@/lib/transactions/groupByDay'
import { dayTransferTotals } from '@/lib/transactions/dayTotals'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category, Holding } from '@/types/domain'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { ConnectInvestmentsButton } from '@/components/subscription/ConnectInvestmentsButton'
import { PageBackdrop } from '@/components/ui/PageBackdrop'

// Capped by day, not by row: a partially-shown day would print an IN/OUT total covering rows the
// user can't see.
const TRANSFER_DAY_LIMIT = 12
const DEFAULT_RANGE: TrendRange = '1W'
const GRANULARITY: Granularity = 'day'
/** How many of the window's biggest movers sit under the chart. */
const MOVER_COUNT = 3

/** Trend is the value over time; breakdown is what it's made of today, as the allocation ring. */
type InvestmentView = 'trend' | 'breakdown'

type Mover = { holding: Holding; change: HoldingChange & { pct: number } }

/**
 * How the investments are doing: the portfolio line, which holdings moved it, and what's held.
 *
 * One screen for every account and for each one alone. Opened from the switcher it shows whatever
 * was last picked; Net Worth's investment rows set the picker to their account before switching
 * here, so tapping an account lands straight on its performance with nothing in between.
 */
export function InvestmentsScreen() {
  const [filterId, setFilterId] = useInvestmentAccountFilter()
  const [scope] = useNetWorthScope()
  const { isFlagOn, access } = useSubscription()
  const {
    portfolio,
    selectedAccount,
    shownAccounts,
    holdings,
    holdingsLoading,
    holdingsFailed,
    holdingsStatus,
    leftOutOfChart,
    investmentHistory,
  } = useInvestmentScope(filterId)
  const { investmentAccounts, holdingsByAccount, histories } = portfolio
  const { feed, categoryById, refresh } = useTransactionFeed()
  const refreshControl = usePullToRefresh(refresh)
  const { isMasked } = useAmountsMasked()
  const shownIds = useMemo(() => new Set(shownAccounts.map((a) => a.account_id)), [shownAccounts])

  // The selected account's own query, for its loading and error states (relink needed); its data is
  // the same cache entry useLiveInvestments reads. With the flag on, holdingsStatus says all of it.
  const singleHoldings = useHoldings(
    !isFlagOn && selectedAccount ? { itemId: selectedAccount.itemId, accountId: selectedAccount.account_id } : null,
  )
  const needsRelink = singleHoldings.error?.message.includes('ADDITIONAL_CONSENT_REQUIRED') ?? false

  const hasHoldings = holdings.length > 0

  const balance = shownAccounts.reduce((sum, a) => sum + (a.balances?.current ?? 0), 0)
  const items = useMemo(() => feed.filter((item) => item.accountId != null && shownIds.has(item.accountId)), [feed, shownIds])
  const principal = useMemo(() => netPrincipal(items), [items])
  const totalGain = useMemo(() => investmentHeadlineGain(balance, principal, holdings), [balance, principal, holdings])

  const shownItemIds = useMemo(() => [...new Set(shownAccounts.map((a) => a.itemId))], [shownAccounts])

  const [view, setView] = useState<InvestmentView>('trend')
  // For the fade under the pinned tabs and the chart's live dot, which follow it without this whole screen being drawn again.
  const position = useScrollPosition()
  const lazyImages = useLazyScope()
  // The latest days of transfers first, the rest one tap away, like a position's trades.
  const [showAllTransfers, setShowAllTransfers] = useState(false)
  const isTrend = view === 'trend'
  // A holding's own page, pushed on this tab's stack: it slides in, and swipes back. Opened with the
  // picked account — or from inside one account's card — it's scoped to that account, so a security
  // held in two accounts shows only that account's shares and trades; otherwise the security merged
  // into one position.
  const openHolding = (securityId: string, accountId = selectedAccount?.account_id ?? '') =>
    router.push({ pathname: '/(tabs)/net-worth/holding', params: { securityId, accountId } })

  const history = investmentHistory.history
  const trendPoints = useMemo(
    () => fillCalendarDays(history?.points ?? []).map((p) => ({ ...p, start: p.date, bucket: bucketOf(p.date, GRANULARITY) })),
    [history],
  )
  const { activeRange, chooseRange, viewport, handleZoomStart, handleZoomEnd, handleZoom, selectedIndex, handleSelect } =
    useTrendViewport({
      earliestDay: dayOf(investmentHistory.earliest),
      todayDay: dayOf(investmentHistory.today),
      yearStartDay: dayOf(`${investmentHistory.today.slice(0, 4)}-01-01`),
      defaultRange: DEFAULT_RANGE,
    })
  const visible = useMemo(() => visiblePoints(trendPoints, GRANULARITY, viewport), [trendPoints, viewport])
  const slots = useMemo(() => viewportBuckets(viewport, GRANULARITY), [viewport])
  const linePoints = useMemo(() => visible.map((p) => ({ value: p.value })), [visible])
  // Deposits and withdrawals as dots on the line, read from each account's own activity: money in gain
  // green and money out loss red, the same colours a position's chart gives its buys and sells. Across
  // several accounts each dot names its account — "to Individual", "from ROTH IRA" — so a transfer
  // between two of them reads as the pair it is rather than two unexplained dots.
  const flowMarkers = useMemo(() => {
    const dates = visible.map((p) => p.date)
    const flows = shownAccounts.flatMap((account) =>
      cashFlowMarkers(histories.get(account.account_id)?.inputs?.activity ?? [], dates).map((flow) => ({ ...flow, account })),
    )
    const named = shownAccounts.length > 1
    const largest = Math.max(0, ...flows.map((f) => f.amount))
    return flows.map((f) => {
      const word = f.kind === 'deposit' ? 'DEPOSIT' : 'WITHDRAWAL'
      const amount = isMasked ? '' : ` ${formatAmount(f.amount)}`
      const where = named ? ` ${f.kind === 'deposit' ? 'TO' : 'FROM'} ${f.account.name.toUpperCase()}` : ''
      return {
        index: f.index,
        color: f.kind === 'deposit' ? colors.gain : colors.loss,
        radius: markerRadius(f.amount, largest),
        label: `${word}${amount}${where}`,
      }
    })
  }, [shownAccounts, histories, visible, isMasked])
  const reading = windowReading(visible, selectedIndex)
  const chartNotes = useMemo(
    () =>
      [chartOmissionNote(leftOutOfChart), tradesNote(investmentHistory.trades, shownAccounts.length > 1)].filter(
        (note) => note !== null,
      ),
    [leftOutOfChart, investmentHistory.trades, shownAccounts.length],
  )
  // The line ends on what it includes, so with an account left out the resting headline is the balance.
  const isBalanceHeadline = !isTrend || !reading || (leftOutOfChart.length > 0 && selectedIndex == null)

  // Across every account the page lists the accounts — how each did — each opening onto its own
  // view. Every gain on the page — headline, accounts, positions — is measured from one date: the
  // chart's window in trend, and in breakdown the start of the history, so breakdown reads exactly
  // what trend does on ALL.
  const isAll = selectedAccount == null && investmentAccounts.length > 1
  const historyStart = trendPoints[0]?.date ?? null
  const windowStart = isTrend ? (visible[0]?.date ?? null) : historyStart
  const accountSummaries = useMemo<AccountSummaryRow[]>(() => {
    if (!isAll) return []
    return [...investmentAccounts]
      .sort((a, b) => (b.balances?.current ?? 0) - (a.balances?.current ?? 0))
      .map((account) => {
        const isLeftOut = leftOutOfChart.some((a) => a.accountId === account.account_id)
        const points = isLeftOut ? undefined : histories.get(account.account_id)?.history?.points
        return {
          accountId: account.account_id,
          name: account.name,
          logo: account.institutionLogo || null,
          icon: accountFallbackIcon('investment', account.itemId),
          value: account.balances?.current ?? 0,
          gain: points && windowStart ? rangeGain(fillCalendarDays(points), windowStart) : null,
          holdings: holdingsByAccount.get(account.account_id) ?? [],
        }
      })
  }, [isAll, investmentAccounts, leftOutOfChart, histories, windowStart, holdingsByAccount])
  // Each position's change from the same date. Read against the account's own trades — pooled
  // across accounts they'd undo the wrong position.
  const changeFor = useMemo(
    () =>
      windowStart
        ? (holding: Holding, accountId: string): RangeChange | null => {
            const inputs = histories.get(accountId)?.inputs
            if (!inputs) return null
            return holdingRangeChange({
              holding,
              activity: inputs.activity,
              closes: inputs.closes,
              splits: inputs.splits,
              start: windowStart,
              today: investmentHistory.today,
            })
          }
        : undefined,
    [windowStart, histories, investmentHistory.today],
  )
  // A row's change over the chart's window. The rows merge a security across the accounts in view,
  // so each account's share is read against its own trades and the shares pooled.
  const positionChange = useMemo(
    () =>
      changeFor
        ? (merged: Holding): HoldingChange | null =>
            poolRangeChanges(
              shownAccounts.flatMap((account) => {
                const own = holdingsByAccount.get(account.account_id)?.find((h) => h.securityId === merged.securityId)
                return own ? [changeFor(own, account.account_id)] : []
              }),
            )
        : undefined,
    [changeFor, shownAccounts, holdingsByAccount],
  )
  // The window's biggest moves, up or down, among the positions in view: each security once, pooled
  // across accounts like its row, so a mover's chip and its row agree. Cash doesn't move.
  const movers = useMemo<Mover[]>(() => {
    if (!positionChange) return []
    const moved: Mover[] = []
    for (const holding of holdings) {
      if (holding.type === 'cash') continue
      const change = positionChange(holding)
      if (!change || change.pct == null) continue
      moved.push({ holding, change: { gain: change.gain, pct: change.pct } })
    }
    return moved.sort((a, b) => Math.abs(b.change.pct) - Math.abs(a.change.pct)).slice(0, MOVER_COUNT)
  }, [positionChange, holdings])
  // With new-tabs on, the page is tinted the way its chart went, as the Overview's is.
  const isNew = useNewTabs()
  const windowUp = ((visible.length >= 2 ? rangeGain(visible, visible[0].date)?.gain : 0) ?? 0) >= 0
  const tint = isNew ? (windowUp ? 'up' : 'down') : null
  // Trend reads the chart's window, like Net Worth; breakdown reads the whole history, what trend
  // shows on ALL. Both fall back to total return until the line exists.
  const shown = isTrend
    ? (reading?.gain ?? totalGain)
    : ((historyStart && trendPoints.length >= 2 ? rangeGain(trendPoints, historyStart) : null) ?? totalGain)
  // The headline names its window only where nothing else on screen does: "All time" on Allocation,
  // which has no chart. On Trend the range tabs name the window, and the chart labels the day being
  // read right over its cursor, so the headline says neither again.
  const headlineCaption = isTrend ? undefined : RANGE_LABELS.ALL
  const weightOf = useMemo(() => {
    const total = holdings.reduce((sum, h) => sum + Math.max(0, h.institutionValue ?? 0), 0)
    return (holding: Holding) => (total > 0 ? Math.max(0, holding.institutionValue ?? 0) / total : 0)
  }, [holdings])

  const days = useMemo(() => groupByDay(items), [items])
  const shownDays = showAllTransfers ? days : days.slice(0, TRANSFER_DAY_LIMIT)
  const hasHiddenTransfers = shownDays.length < days.length

  const header = (
    <NetWorthHeader
      position={position}
      actions={
        investmentAccounts.length > 0 ? (
          <View className="items-center justify-center" style={{ width: 44, height: 44 }}>
            <View
              className="items-center justify-center rounded-full"
              style={isNew ? { width: 40, height: 40, backgroundColor: colors.surface, ...shadow.chip } : { width: 36, height: 36, borderWidth: 1, borderColor: colors.borderCard }}
            >
              <AccountsFilterDropdown
                accounts={investmentAccounts}
                selectedAccountId={selectedAccount?.account_id ?? null}
                onSelect={setFilterId}
                variant="icon"
              />
            </View>
          </View>
        ) : null
      }
    />
  )

  if (!portfolio.accounts.isLoading && investmentAccounts.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }} edges={['top']}>
        <PageBackdrop />
        {/* The tabs stay reachable with nothing to show, or the view would strand you here. */}
        <View className="pt-3">{header}</View>
        <EmptyPreview
          preview={<BalanceOutline listTitle="Your holdings" />}
          title="Track your investments"
          message="Link a brokerage or retirement account to start."
          action={access !== 'own-keys' ? <ConnectInvestmentsButton /> : null}
        />
      </SafeAreaView>
    )
  }

  return (
    <PageTintContext.Provider value={tint}>
    <SafeAreaView style={{ flex: 1, backgroundColor: tint ? newTabs.tints[tint] : pageBackdrop.stops[0] }} edges={['top']}>
      {tint ? null : <PageBackdrop />}
      <ViewLiveScope view="investments" position={position}>
      <LazyImageScope scope={lazyImages}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="pb-10 pt-3"
        style={tint ? { backgroundColor: newTabs.chartPage[tint].page } : undefined}
        refreshControl={refreshControl}
        // The view tabs stay at the top as the page scrolls.
        stickyHeaderIndices={[0]}
        onScroll={(e) => {
          position.scrolledTo(e.nativeEvent.contentOffset.y)
          lazyImages.scrolledTo(e.nativeEvent.contentOffset.y)
        }}
        onContentSizeChange={lazyImages.checkAll}
        scrollEventThrottle={16}
      >
        {header}
        {tint ? <ChartPageFade tint={tint} /> : null}

        {/* 8pt under the tabs, as on the Overview. */}
        <View className="mt-2">
          <BalanceHeadline
            label={selectedAccount?.name}
            value={isBalanceHeadline ? balance : reading.value}
            change={shown ? { amount: shown.gain, pct: shown.pct } : null}
            caption={shown ? headlineCaption : undefined}
            isMasked={isMasked}
            // Only the whole portfolio is remembered: one account's balance would count from everyone's.
            seenKey={filterId == null ? 'investments' : undefined}
            isInstant={isTrend && (selectedIndex != null || activeRange == null)}
            isHidden={scope !== 'investments'}
            info={hasHoldings ? <FreshnessInfo itemIds={shownItemIds} pricedAsOf={holdingsPricedAsOf(holdings)} /> : undefined}
            // Trend or Allocation, as a small icon switch at the end of the change line.
            accessory={hasHoldings ? <IconSwitch options={VIEW_OPTIONS} value={view} onChange={setView} size="sm" /> : undefined}
          />
        </View>

        {!hasHoldings && (isFlagOn ? holdingsStatus === 'fetching' : holdingsLoading) ? (
          <View className="items-center py-8">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : !isFlagOn && holdingsFailed ? (
          <Text className="px-5 py-8 text-center font-sans text-sm text-textMuted">
            {needsRelink
              ? 'This institution needs to be reconnected to share holdings. Remove and relink it from Settings → Institutions.'
              : "Couldn't load holdings."}
          </Text>
        ) : !isFlagOn && !hasHoldings ? (
          <Text className="py-8 text-center font-sans text-sm text-textMuted">No holdings to show</Text>
        ) : !hasHoldings ? (
          <View className="items-center gap-3 px-8 py-8">
            {holdingsStatus === 'loading' ? <ActivityIndicator color={colors.primary} /> : null}
            <Text className="text-center font-sans text-sm leading-5 text-textPrimary">{holdingsMessage(holdingsStatus)}</Text>
            {holdingsStatus === 'bank-only' ? <ConnectInvestmentsButton /> : null}
          </View>
        ) : (
          <>
            {isTrend ? (
              <View className="mt-6">
                {history ? (
                  <InvestmentHistoryChart
                    history={history}
                    points={linePoints}
                    slots={visible}
                    granularity={GRANULARITY}
                    slotStart={slots.first}
                    slotCount={slots.count}
                    baseline={visible[0]?.value ?? 0}
                    isUp={windowUp}
                    selectedIndex={selectedIndex}
                    onSelect={handleSelect}
                    onZoomStart={handleZoomStart}
                    onZoomEnd={handleZoomEnd}
                    onZoom={handleZoom}
                    activeRange={activeRange}
                    onRangeChange={chooseRange}
                    markers={flowMarkers}
                    isLoading={investmentHistory.isLoading}
                    isRateLimited={investmentHistory.isRateLimited}
                    tradesUnavailable={!isFlagOn && investmentHistory.tradesUnavailable}
                    notes={chartNotes}
                    isMasked={isMasked}
                  />
                ) : (
                  <View className="items-center justify-center" style={{ height: 220 }}>
                    <ActivityIndicator color={colors.textMuted} />
                  </View>
                )}
              </View>
            ) : (
              // Allocation: the classes as one bar, then each holding sized by what it's worth.
              <View className="mt-5 gap-5 px-5 pb-1">
                <AssetAllocation holdings={holdings} />
                <HoldingsHeatMap holdings={holdings} onOpen={(securityId) => openHolding(securityId)} />
              </View>
            )}

            <View className="mt-6 gap-7 px-5">
              {isTrend && movers.length > 0 ? (
                <View className="gap-3">
                  <SectionTitle title="Top movers" />
                  <View className="flex-row gap-2.5">
                    {movers.map((mover) => (
                      <MoverTile key={mover.holding.securityId} mover={mover} isMasked={isMasked} onPress={() => openHolding(mover.holding.securityId)} />
                    ))}
                  </View>
                </View>
              ) : null}

              {/* Across every account, each account is its own card with its positions folded under
                  it; one account in view, its positions are the list. */}
              {isAll ? (
                <AccountList
                  rows={accountSummaries}
                  isMasked={isMasked}
                  changeFor={isTrend ? changeFor : undefined}
                  weightOf={isTrend ? undefined : weightOf}
                  onOpenHolding={openHolding}
                  onOpenAccount={setFilterId}
                />
              ) : (
                <GroupCard
                  icon="list"
                  color={flowColors.invested}
                  title={isTrend ? 'Positions' : 'Assets'}
                  // The rows' changes follow the chart's range, which the range tabs already name.
                  right={isTrend ? undefined : <Text className="font-sans text-xs text-textSecondary">Share of portfolio</Text>}
                >
                  <HoldingRows
                    holdings={holdings}
                    isMasked={isMasked}
                    onOpen={openHolding}
                    changeFor={isTrend ? positionChange : undefined}
                    weightOf={isTrend ? undefined : weightOf}
                  />
                </GroupCard>
              )}
            </View>
          </>
        )}

        {/* Money moved in and out of the account. One account only: across all of them the list is
            mostly transfers between them, which say nothing about performance. */}
        {selectedAccount && items.length > 0 ? (
          // A card like the lists above it: the name and the net in or out on its header, each day's
          // transfers inside, split by hairlines.
          <View className="mt-7 px-5">
            <GroupCard
              icon="swap-horizontal"
              color={colors.primary}
              title="Transfers"
              right={
                principal !== null ? (
                  <Text className="font-sansSemi text-sm text-textPrimary" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatMaskableAmount(Math.abs(principal), isMasked)} {principal < 0 ? 'out' : 'in'}
                  </Text>
                ) : undefined
              }
            >
              <InvestmentTransferDays shownDays={shownDays} categoryById={categoryById} />
              {hasHiddenTransfers ? <ShowAllRow label="Show all transfers" onPress={() => setShowAllTransfers(true)} /> : null}
            </GroupCard>
          </View>
        ) : null}
        <TabBarSpacer />
      </ScrollView>
      </LazyImageScope>
      </ViewLiveScope>
    </SafeAreaView>
    </PageTintContext.Provider>
  )
}

/**
 * One of the window's biggest movers, a white tile on the card shadow: its mark and symbol, then its
 * value and how far it moved, the change alone carrying gain green or loss red. No rim, no rules and
 * no fill: space splits what it is from how it did. Opens the holding's own page.
 */
function MoverTile({ mover, isMasked, onPress }: { mover: Mover; isMasked: boolean; onPress: () => void }) {
  const { holding, change } = mover
  const label = holdingLabel(holding)
  const isNew = usePageTint() != null
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatGainPct(change.pct)}`}
      className="flex-1"
      style={[isNew ? shadow.lift : shadow.sm, { borderRadius: isNew ? newTabs.groupRadius : borderRadius.md, backgroundColor: colors.surface }]}
    >
      {/* Grows to fill the tile, so a row of tiles keeps one height, but from its content's size:
          flex-1 would start it at zero, and the tile collapses whenever the page re-measures. */}
      <View className="grow">
        <View className="items-center gap-1.5 px-2 pb-3 pt-3.5">
          <SecurityMark uri={securityLogoUrl(holding)} monogram={monogramText(label)} color={assetClass(holding.type).color} size={36} />
          {/* A long symbol scrolls and fades like a list row's name (ScrollingText), never cut off.
              Stretched to the tile's width: left to size to its text it'd never be narrower than it. */}
          <View className="self-stretch">
            <ScrollingText align="center" className="font-sansSemi text-amount text-textPrimary" pressProps={{ onPress }} fadeColor={colors.surface}>
              {label}
            </ScrollingText>
          </View>
        </View>
        <View className="items-center gap-1 pb-3.5 pt-1">
          <Text className="font-sansSemi text-amount text-textPrimary" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
            {holding.institutionValue != null ? formatMaskableAmount(holding.institutionValue, isMasked) : '—'}
          </Text>
          <ChangeLabel change={change.gain} text={formatGainPct(change.pct)} size="xs" />
        </View>
      </View>
    </Pressable>
  )
}

/** The transfer rows, as their own component so only this leaf subscribes to the editor's context. */
function InvestmentTransferDays({
  shownDays,
  categoryById,
}: {
  shownDays: { date: string; items: FeedItem[] }[]
  categoryById: Map<string, Category>
}) {
  const { openTransaction } = useTransactionEditorActions()
  return (
    <>
      {shownDays.map((day, index) => (
        <View key={day.date}>
          {/* Each day is a block: a hairline above it (but the first, under the card's header), the
              date with more room over it than under, and no rule between the date and its first
              transfer, so it reads as the head of the rows below rather than one more row. No tint:
              a teal band here ran into the header's. Its figures add the transfers up: dayTotals
              leaves transfers out, so here every day would read $0.00. */}
          <View className="px-4" style={index > 0 ? { borderTopWidth: 1, borderColor: colors.primaryHairline } : undefined}>
            <DayGroupHeader
              date={day.date}
              items={day.items}
              totalsFor={dayTransferTotals}
              className="flex-row items-center justify-between pb-1 pt-4"
            />
          </View>
          {day.items.map((item, itemIndex) => {
            const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
            return (
              <View
                key={item.id}
                className="px-4"
                style={itemIndex > 0 ? { borderTopWidth: 1, borderColor: colors.primaryHairline } : undefined}
              >
                <TransactionRow
                  item={item}
                  categoryName={category?.name ?? 'Uncategorized'}
                  categoryColor={category?.color ?? colors.textMuted}
                  categoryIcon={category?.icon ?? null}
                  reimbursementCategoryName={
                    item.reimbursementCategoryId ? (categoryById.get(item.reimbursementCategoryId)?.name ?? null) : null
                  }
                  onPress={openTransaction}
                />
              </View>
            )
          })}
        </View>
      ))}
    </>
  )
}

const VIEW_OPTIONS: Array<IconSwitchOption<InvestmentView>> = [
  { value: 'trend', icon: 'analytics-outline', label: 'Trend' },
  { value: 'breakdown', icon: 'pie-chart-outline', label: 'Allocation' },
]
