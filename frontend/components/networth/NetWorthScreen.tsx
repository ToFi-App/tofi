import { useMemo, useState } from 'react'
import { router } from 'expo-router'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { SafeAreaView } from 'react-native-safe-area-context'
import { colors, newTabs, newTabsType, pageBackdrop } from '@/constants/theme'
import { useAccountOrder } from '@/hooks/useAccountOrder'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { usePlaidCredentials } from '@/hooks/usePlaidCredentials'
import { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { useSubscription } from '@/hooks/useSubscription'
import { usePlanEndedDismissed } from '@/hooks/usePlanEndedDismissed'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { AccountRow } from '@/components/accounts/AccountRow'
import { NetWorthPanel } from '@/components/accounts/NetWorthPanel'
import { AccountGroup } from '@/components/networth/AccountGroup'
import { HeaderIconButton, NetWorthHeader } from '@/components/networth/NetWorthHeader'
import { SectionTitle } from '@/components/networth/ListCard'
import { ReorderableList } from '@/components/accounts/ReorderableList'
import { AddAccountFlowSheet } from '@/components/accounts/AddAccountFlowSheet'
import { AccountDetailSheet } from '@/components/accounts/AccountDetailSheet'
import { useInvestmentPortfolio } from '@/hooks/useInvestmentPortfolio'
import { setInvestmentAccountFilter } from '@/hooks/useInvestmentAccountFilter'
import { setNetWorthScope } from '@/hooks/useNetWorthScope'
import { LazyImageScope, useLazyScope } from '@/components/ui/LazyImage'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadErrorBanner } from '@/components/ui/LoadErrorBanner'
import { EmptyPreview } from '@/components/emptyStates/EmptyPreview'
import { BalanceOutline } from '@/components/emptyStates/outlines'
import { computeNetWorthTotals, isInvestmentAccount, isLiabilityAccount } from '@/lib/accounts/netWorth'
import { CASH_ON_HAND_KEY } from '@/lib/accounts/composition'
import type { Account } from '@/types/domain'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { PageBackdrop } from '@/components/ui/PageBackdrop'
import { LOOKOUT_Y, LookoutBackdrop } from '@/components/widgets/LookoutBackdrop'
import { PageTintContext } from '@/components/widgets/PageTint'
import { Widget } from '@/components/widgets/Widget'
import { MONTHS_BEHIND, useMonthsBehind } from '@/hooks/useMonthHills'
import { useNetWorthHistory } from '@/hooks/useNetWorthHistory'
import { useNewTabs } from '@/lib/featureFlags/newTabs'

const EMPTY_ACCOUNTS: Account[] = []
/** Where the balance and chart start with nothing above them but the tabs: 12 over the 44pt row, 12 under it. */
const PANEL_Y = 68
const LOOKOUT_BELOW_PANEL_TOP = LOOKOUT_Y - PANEL_Y

export function NetWorthScreen() {
  const isNew = useNewTabs()
  // Which way the chart's window went: with new-tabs on, the page is tinted to match.
  const [isUp, setIsUp] = useState(true)
  const tint = isNew ? (isUp ? 'up' : 'down') : null
  const [panelY, setPanelY] = useState(PANEL_Y)
  const [cashOpen, setCashOpen] = useState(true)
  const [investOpen, setInvestOpen] = useState(true)
  const [creditOpen, setCreditOpen] = useState(true)
  // 'cash' is the built-in cash row, which has no Plaid account behind it.
  const [detailTarget, setDetailTarget] = useState<Account | 'cash' | null>(null)
  // Investment balances at the market's latest prices, shared with the Investments view, so the
  // list, net worth and that view all show the same figure for an account.
  const { accounts, liveAccounts, investmentAccounts, histories: investmentHistories } = useInvestmentPortfolio()
  const accountOrder = useAccountOrder()
  // A lifted row and a scrolling page are the same downward drag, so the page stops while
  // a row is in the air.
  const [isDragging, setIsDragging] = useState(false)
  // Whether the page has scrolled under the pinned tabs, which fade it out only then.
  const [isScrolled, setIsScrolled] = useState(false)
  const lazyImages = useLazyScope()
  const { isMasked } = useAmountsMasked()
  const { feed, categoryById, isLoading: feedIsLoading, refresh } = useTransactionFeed()
  // Also refetches accounts.list inside, which is where every balance on this screen lives.
  const refreshControl = usePullToRefresh(refresh)
  const months = useMonthsBehind(feed, MONTHS_BEHIND, isNew)
  const credentials = usePlaidCredentials()
  const addAccount = useAddAccountFlow()
  const { access, overview } = useSubscription()
  const planEnded = usePlanEndedDismissed(overview?.plan)
  const { error, setError, isConnecting } = addAccount

  // Investments are assets but not spendable cash — buys/sells/dividends inside them are
  // neither household expenses nor income, so they get their own section and a holdings
  // view instead of a transaction list.
  const cashAccounts = useMemo(
    () => (liveAccounts ?? []).filter((a) => !isLiabilityAccount(a) && !isInvestmentAccount(a)),
    [liveAccounts],
  )
  // Net worth's investment bands read the same rebuild the Investments view draws its line from.
  const rebuiltSeries = useMemo(() => {
    const series = new Map<string, Array<{ date: string; value: number }>>()
    for (const [accountId, state] of investmentHistories) if (state.history) series.set(accountId, state.history.points)
    return series
  }, [investmentHistories])
  const history = useNetWorthHistory(liveAccounts ?? EMPTY_ACCOUNTS, feed, rebuiltSeries)
  const investmentsValue = useMemo(
    () => investmentAccounts.reduce((sum, a) => sum + (a.balances?.current ?? 0), 0),
    [investmentAccounts],
  )
  const creditAccounts = useMemo(() => (liveAccounts ?? []).filter(isLiabilityAccount), [liveAccounts])

  // totalAssets includes cash on hand, which is exactly what the Cash Accounts section totals
  // now that the Cash row lives inside it.
  const { totalAssets, totalLiabilities, cashOnHand, netWorth } = useMemo(
    () => computeNetWorthTotals(liveAccounts ?? [], feed),
    [liveAccounts, feed],
  )

  const detail = useMemo(() => {
    if (detailTarget == null) return null
    if (detailTarget === 'cash') {
      return {
        title: 'Cash',
        balance: cashOnHand,
        variant: 'cashOnHand' as const,
        // The built-in cash row has no institution behind it, so no item either — and so no logo.
        itemId: null,
        logo: null,
        items: feed.filter((item) => item.source === 'manual'),
        emptyLabel: 'No cash transactions yet',
      }
    }
    return {
      title: detailTarget.name,
      balance: detailTarget.balances?.current ?? 0,
      itemId: detailTarget.itemId,
      logo: detailTarget.institutionLogo,
      variant: isLiabilityAccount(detailTarget) ? ('credit' as const) : isInvestmentAccount(detailTarget) ? ('investment' as const) : ('cash' as const),
      items: feed.filter((item) => item.accountId === detailTarget.account_id),
      emptyLabel: 'No transactions for this account',
    }
  }, [detailTarget, feed, cashOnHand])

  // itemErrors suppresses the empty state: with every item failing there are no accounts to
  // show, but "link your first account" would be a lie — the accounts exist and are broken.
  // Falling through renders the per-institution warnings that say so.
  // Without own Plaid keys, a bank is optional: the page shows, for cash and Apple accounts.
  if (
    access === 'own-keys' &&
    !accounts.isLoading &&
    (accounts.data?.length ?? 0) === 0 &&
    accounts.itemErrors.length === 0 &&
    !credentials.isLoading
  ) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }} edges={['top']}>
        <PageBackdrop />
        <View className="px-5 pt-4">{error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}</View>
        <EmptyPreview
          preview={<BalanceOutline listTitle="Your accounts" />}
          title="See what you’re worth"
          message={
            credentials.data
              ? 'Link your first account and ToFi adds up what you have and what you owe.'
              : 'Connect your Plaid developer account first, then link your banks.'
          }
          action={
            credentials.data
              ? { label: 'Link Account', onPress: addAccount.connectFirstAccount, loading: addAccount.isConnecting }
              : { label: 'Connect Plaid', onPress: () => router.push('/(tabs)/settings/plaid-account') }
          }
        />
      </SafeAreaView>
    )
  }

  const accountGroups = (
    <>
      <AccountGroup
        kind="cash"
        title="Cash"
        total={totalAssets - investmentsValue}
        isMasked={isMasked}
        isOpen={cashOpen}
        onToggle={() => setCashOpen((v) => !v)}
      >
        <View>
          <ReorderableList
            items={cashAccounts}
            keyExtractor={(account) => account.account_id}
            onDragStateChange={setIsDragging}
            onReorder={(next) => accountOrder.setOrder(next.map((a) => a.account_id))}
            renderItem={(account, { handlers }) => (
              <AccountRow
                isFirst={account === cashAccounts[0]}
                name={account.name}
                balance={account.balances?.current ?? 0}
                variant="cash"
                logo={account.institutionLogo}
                itemId={account.itemId}
                isMasked={isMasked}
                onPress={() => setDetailTarget(account)}
                {...handlers}
              />
            )}
          />
          <AccountRow
            isFirst={cashAccounts.length === 0}
            name="Cash"
            balance={cashOnHand}
            variant="cashOnHand"
            isMasked={isMasked}
            onPress={() => setDetailTarget('cash')}
          />
        </View>
      </AccountGroup>

      {investmentAccounts.length > 0 ? (
        <AccountGroup
          kind="investments"
          title="Investments"
          total={investmentsValue}
          isMasked={isMasked}
          isOpen={investOpen}
          onToggle={() => setInvestOpen((v) => !v)}
        >
          <ReorderableList
            items={investmentAccounts}
            keyExtractor={(account) => account.account_id}
            onDragStateChange={setIsDragging}
            onReorder={(next) => accountOrder.setOrder(next.map((a) => a.account_id))}
            renderItem={(account, { handlers }) => (
              <AccountRow
                isFirst={account === investmentAccounts[0]}
                name={account.name}
                balance={account.balances?.current ?? 0}
                variant="investment"
                logo={account.institutionLogo}
                itemId={account.itemId}
                isMasked={isMasked}
                // Straight to the account's performance: the Investments view, filtered to it.
                onPress={() => {
                  setInvestmentAccountFilter(account.account_id)
                  setNetWorthScope('investments')
                }}
                {...handlers}
              />
            )}
          />
        </AccountGroup>
      ) : null}

      {creditAccounts.length > 0 ? (
        <AccountGroup
          kind="credit"
          title="Credit"
          total={totalLiabilities}
          isMasked={isMasked}
          isOpen={creditOpen}
          onToggle={() => setCreditOpen((v) => !v)}
        >
          <ReorderableList
            items={creditAccounts}
            keyExtractor={(account) => account.account_id}
            onDragStateChange={setIsDragging}
            onReorder={(next) => accountOrder.setOrder(next.map((a) => a.account_id))}
            renderItem={(account, { handlers }) => (
              <AccountRow
                isFirst={account === creditAccounts[0]}
                name={account.name}
                balance={account.balances?.current ?? 0}
                variant="credit"
                limit={account.balances?.limit ?? null}
                logo={account.institutionLogo}
                itemId={account.itemId}
                isMasked={isMasked}
                onPress={() => setDetailTarget(account)}
                {...handlers}
              />
            )}
          />
        </AccountGroup>
      ) : null}
    </>
  )

  return (
    <PageTintContext.Provider value={tint}>
    <SafeAreaView style={{ flex: 1, backgroundColor: tint ? newTabs.tints[tint][0] : pageBackdrop.stops[0] }} edges={['top']}>
      {tint ? null : <PageBackdrop />}
      <LazyImageScope scope={lazyImages}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName={isNew ? 'gap-3 px-5 pb-4 pt-3' : 'gap-6 px-5 pb-4 pt-3'}
        refreshControl={refreshControl}
        // The colour the hills run out into, for the rest of the page and past its end.
        style={tint ? { backgroundColor: newTabs.lookout[tint].page } : undefined}
        scrollEnabled={!isDragging}
        // The view tabs stay at the top as the page scrolls.
        stickyHeaderIndices={[0]}
        onScroll={(e) => {
          setIsScrolled(e.nativeEvent.contentOffset.y > 0)
          lazyImages.scrolledTo(e.nativeEvent.contentOffset.y)
        }}
        onContentSizeChange={lazyImages.checkAll}
        scrollEventThrottle={16}
      >
        {/* Edge to edge, past the page's side padding, so the pinned row covers what scrolls under it.
            Pulled up 16pt against the page's 24pt gap, so the balance sits 8pt under the tabs, as on
            Investments. */}
        <View className={isNew ? '-mx-5' : '-mx-5 -mb-4'}>
          <NetWorthHeader
            isScrolled={isScrolled}
            actions={
              <HeaderIconButton onPress={addAccount.beginAddAccount} accessibilityLabel="Add account" disabled={isConnecting}>
                <Ionicons name="add" size={19} color={colors.textPrimary} />
              </HeaderIconButton>
            }
          />
        </View>

        {/* After the pinned row, which has to come first, and lower with the chart when a notice pushes it down. */}
        {tint ? <LookoutBackdrop months={months} tint={tint} y={panelY + LOOKOUT_BELOW_PANEL_TOP} /> : null}

        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
        <LoadErrorBanner />

        {/* Why connected accounts are missing. With none connected yet nothing is said: the "+" above
            is the way to add one. */}
        {access === 'none' && overview?.plan && !planEnded.isDismissed ? (
          <PlanEndedCard
            plan={overview.plan}
            onSubscribe={() => router.push('/plan')}
            onDismiss={planEnded.dismiss}
          />
        ) : null}

        {/* A failed reorder has already been rolled back to the server's order in the cache,
            so this explains a move the user watched snap back rather than announcing a
            failure they can't see. */}
        {accountOrder.error ? (
          <ErrorBanner message="Couldn't save the new account order." onDismiss={accountOrder.resetError} />
        ) : null}

        {/* Per-institution failures. The rest of the screen is live, so these are shown inline
            rather than as an error state — before, any one of them took the whole screen down. */}
        {accounts.itemErrors.map((itemError) => (
          <View key={itemError.itemId} className="flex-row items-start gap-2 rounded-xl bg-surface p-4">
            <Ionicons name="warning-outline" size={16} color={colors.expense} />
            <View className="flex-1 gap-1">
              <Text className="font-sansMed text-sm text-textPrimary">
                Couldn&apos;t load {itemError.institutionName}
              </Text>
              <Text className="font-sans text-xs leading-4 text-textMuted">
                Its balances and transactions are out of date.
              </Text>
              <Pressable
                onPress={() => addAccount.repairConnection(itemError.itemId)}
                disabled={isConnecting}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Reconnect ${itemError.institutionName}`}
                className="pt-1"
              >
                <Text className="font-sansMed text-xs text-primary">Reconnect</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <View onLayout={(e) => setPanelY(e.nativeEvent.layout.y)}>
          <NetWorthPanel
            history={history}
            onDirection={setIsUp}
            netWorth={netWorth}
            isLoading={accounts.isLoading}
            isHistoryLoading={accounts.isLoading || feedIsLoading}
            isMasked={isMasked}
          />
        </View>

        {/* Every account, grouped by the kind of money it holds. Cash is always rendered: its
            built-in Cash row is present even with nothing linked. */}
        {isNew ? (
          // Deep enough at the foot that the last row's square corners clear the card's round ones.
          <Widget isFlush style={{ paddingBottom: 22 }}>
            <View className="justify-center px-4" style={{ minHeight: 32 }}>
              <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
                Accounts
              </Text>
            </View>
            {accountGroups}
          </Widget>
        ) : (
          <View className="gap-4">
            <SectionTitle title="Your accounts" />
            {accountGroups}
          </View>
        )}
        <TabBarSpacer />
      </ScrollView>
      </LazyImageScope>

      <AddAccountFlowSheet flow={addAccount} />

      <AccountDetailSheet
        visible={detail != null}
        title={detail?.title ?? ''}
        balance={detail?.balance ?? 0}
        variant={detail?.variant ?? 'cash'}
        itemId={detail?.itemId ?? null}
        logo={detail?.logo ?? null}
        items={detail?.items ?? []}
        feed={feed}
        emptyLabel={detail?.emptyLabel}
        isMasked={isMasked}
        categoryById={categoryById}
        onClose={() => setDetailTarget(null)}
      />
    </SafeAreaView>
    </PageTintContext.Provider>
  )
}
