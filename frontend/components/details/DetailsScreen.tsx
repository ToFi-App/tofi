import { useMemo } from 'react'
import { Stack, useRouter } from 'expo-router'
import { useAccounts } from '@/hooks/useAccounts'
import { useDuoLayout } from '@/hooks/useDuoLayout'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { useSelectedAccountFilter } from '@/hooks/useSelectedAccountFilter'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { MasterDetail } from '@/components/layout/MasterDetail'
import { useAccountFilterButton } from '@/components/layout/useAccountFilterButton'
import { useWriteMenu } from '@/components/layout/useWriteMenu'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { filterByMonth } from '@/lib/transactions/filterByMonth'
import { groupByDay } from '@/lib/transactions/groupByDay'
import { TransactionDetail } from './TransactionDetail'
import { TransactionList } from './TransactionList'

/** Details: the month's transactions, day by day, and each one's own page. */
export function DetailsScreen({ id }: { id?: string }) {
  const router = useRouter()
  const { feed, categoryById, isLoading, error, dismissError, refresh } = useTransactionFeed()
  const refreshControl = usePullToRefresh(refresh)
  const accounts = useAccounts()
  const [month] = useSelectedMonth()
  const [accountId, setAccountId] = useSelectedAccountFilter()
  const accountFilter = useAccountFilterButton(accounts.data ?? [], accountId, setAccountId)
  const write = useWriteMenu()
  const { twoPane } = useDuoLayout()

  const items = useMemo(() => {
    const inMonth = filterByMonth(feed, month)
    return accountId ? inMonth.filter((item) => item.accountId === accountId) : inMonth
  }, [feed, month, accountId])
  // The list's top row, which is the latest day's first.
  const firstId = useMemo(() => groupByDay(items)[0]?.items[0]?.id ?? null, [items])
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])

  if (isLoading) return <LoadingScreen />

  return (
    <>
      <Stack.Toolbar placement="right">
        {/* Not over one item's own page, where another account's filter could only empty it. */}
        {id && !twoPane ? null : accountFilter.button}
        <Stack.Toolbar.Button
          icon="calendar"
          accessibilityLabel="Calendar"
          onPress={() => router.push('/(tabs)/details/calendar')}
        />
        {write.menu}
      </Stack.Toolbar>
      <MasterDetail
        tab="details"
        routeId={id}
        defaultId={firstId}
        exists={(itemId) => itemById.has(itemId)}
        emptyDetail="No transaction to show for this month"
        refreshControl={refreshControl}
        renderList={(selectedId, select) => (
          <TransactionList
            items={items}
            categoryById={categoryById}
            hasError={error != null}
            onDismissError={dismissError}
            selectedId={selectedId}
            onSelect={select}
          />
        )}
        renderDetail={(itemId) => {
          const item = itemById.get(itemId)
          return item ? <TransactionDetail item={item} categoryById={categoryById} accounts={accounts.data ?? []} /> : null
        }}
      />
      {accountFilter.sheet}
      {write.sheet}
    </>
  )
}
