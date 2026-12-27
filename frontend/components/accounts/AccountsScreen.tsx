import { useMemo, useState } from 'react'
import { router, Stack } from 'expo-router'
import { View } from 'react-native'
import { pageBackdrop } from '@/constants/theme'
import { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { useInvestmentPortfolio } from '@/hooks/useInvestmentPortfolio'
import { usePlaidCredentials } from '@/hooks/usePlaidCredentials'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { MasterDetail } from '@/components/layout/MasterDetail'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { computeNetWorthTotals, isInvestmentAccount, isLiabilityAccount } from '@/lib/accounts/netWorth'
import { AccountDetail } from './AccountDetail'
import { AccountsList } from './AccountsList'
import { CASH_ROW_ID, openInvestments } from './accountRoutes'
import { AddAccountFlowSheet } from './AddAccountFlowSheet'

/** Everything both panes read, worked out once: accounts at live prices, by kind, and their totals. */
function useAccountsData() {
  // Investment balances at the market's latest prices, shared with the Investments page, so the list,
  // net worth and that page all show the same figure for an account.
  const portfolio = useInvestmentPortfolio()
  const { feed, categoryById, isLoading: feedIsLoading, refresh } = useTransactionFeed()
  const accounts = useMemo(() => portfolio.liveAccounts ?? [], [portfolio.liveAccounts])
  // Investments are assets but not spendable cash, so they get a section of their own.
  const cashAccounts = useMemo(() => accounts.filter((a) => !isLiabilityAccount(a) && !isInvestmentAccount(a)), [accounts])
  const creditAccounts = useMemo(() => accounts.filter(isLiabilityAccount), [accounts])
  const totals = useMemo(() => computeNetWorthTotals(accounts, feed), [accounts, feed])
  return { portfolio, accounts, cashAccounts, creditAccounts, totals, feed, categoryById, feedIsLoading, refresh }
}
export type AccountsData = ReturnType<typeof useAccountsData>

/** Accounts: what there is and what's owed, and each account's balance, holdings or activity. */
export function AccountsScreen({ id }: { id?: string }) {
  const data = useAccountsData()
  const { portfolio, accounts, cashAccounts } = data
  const refreshControl = usePullToRefresh(data.refresh)
  const credentials = usePlaidCredentials()
  const addAccount = useAddAccountFlow()
  // A lifted row and a scrolling page are the same downward drag, so the page stops while a row is
  // in the air.
  const [isDragging, setIsDragging] = useState(false)

  // itemErrors suppresses the empty state: with every item failing there are no accounts to show, but
  // "link your first account" would be a lie — the accounts exist and are broken. The list then says
  // so, institution by institution.
  const isEmpty =
    !portfolio.accounts.isLoading &&
    (portfolio.accounts.data?.length ?? 0) === 0 &&
    portfolio.accounts.itemErrors.length === 0 &&
    !credentials.isLoading

  if (isEmpty) {
    return (
      <View style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }}>
        {addAccount.error ? (
          <View className="px-5 pt-32">
            <ErrorBanner message={addAccount.error} onDismiss={() => addAccount.setError(null)} />
          </View>
        ) : null}
        {!credentials.data ? (
          <EmptyState
            message="Connect your Plaid developer account to get started"
            actionLabel="Connect Plaid"
            onAction={() => router.push('/(tabs)/settings/plaid-account')}
          />
        ) : (
          <EmptyState
            message="Link your first account to get started"
            actionLabel="Link Account"
            onAction={addAccount.connectFirstAccount}
          />
        )}
      </View>
    )
  }

  return (
    <>
      <Stack.Toolbar placement="right">
        {portfolio.investmentAccounts.length > 0 ? (
          <Stack.Toolbar.Button icon="chart.line.uptrend.xyaxis" accessibilityLabel="Investments" onPress={() => openInvestments(null)} />
        ) : null}
        <Stack.Toolbar.Button
          icon="plus"
          accessibilityLabel="Add account"
          disabled={addAccount.isConnecting}
          onPress={addAccount.beginAddAccount}
        />
      </Stack.Toolbar>
      <MasterDetail
        tab="accounts"
        routeId={id}
        defaultId={portfolio.accounts.isLoading ? null : (cashAccounts[0]?.account_id ?? CASH_ROW_ID)}
        exists={(accountId) => accountId === CASH_ROW_ID || accounts.some((a) => a.account_id === accountId)}
        emptyDetail={portfolio.accounts.isLoading ? 'Loading…' : "This account isn't linked anymore."}
        refreshControl={refreshControl}
        listScrollEnabled={!isDragging}
        renderList={(selectedId, select) => (
          <AccountsList data={data} addAccount={addAccount} selectedId={selectedId} onSelect={select} onDragStateChange={setIsDragging} />
        )}
        renderDetail={(accountId) => <AccountDetail data={data} accountId={accountId} />}
      />
      <AddAccountFlowSheet flow={addAccount} />
    </>
  )
}
