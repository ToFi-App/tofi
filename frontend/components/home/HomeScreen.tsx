import { useRef } from 'react'
import { View, type ScrollViewInstance } from 'react-native'
import { Stack } from 'expo-router'
import { pageBackdrop } from '@/constants/theme'
import { useAccounts } from '@/hooks/useAccounts'
import { useDuoLayout } from '@/hooks/useDuoLayout'
import { useHomeTabReselect } from '@/hooks/useHomeTabReselect'
import { useMonthCategories } from '@/hooks/useMonthCategories'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { useSelectedAccountFilter } from '@/hooks/useSelectedAccountFilter'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { MasterDetail } from '@/components/layout/MasterDetail'
import { useAccountFilterButton } from '@/components/layout/useAccountFilterButton'
import { useWriteMenu } from '@/components/layout/useWriteMenu'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { categorySelectionId, parseCategorySelection } from '@/lib/transactions/categoryTransactions'
import { CategoryDetail } from './CategoryDetail'
import { HomeList } from './HomeList'

/** Home: the month's figures and its categories, and what each category was spent on. */
export function HomeScreen({ id }: { id?: string }) {
  const { isLoading, error, dismissError, refresh } = useTransactionFeed()
  const refreshControl = usePullToRefresh(refresh)
  const accounts = useAccounts()
  const [accountId, setAccountId] = useSelectedAccountFilter()
  const accountFilter = useAccountFilterButton(accounts.data ?? [], accountId, setAccountId)
  const write = useWriteMenu()
  const { twoPane } = useDuoLayout()
  const data = useMonthCategories()

  const listRef = useRef<ScrollViewInstance>(null)
  useHomeTabReselect(() => listRef.current?.scrollTo({ y: 0, animated: true }))

  if (isLoading) return <LoadingScreen />
  if (!accounts.isLoading && (accounts.data?.length ?? 0) === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }}>
        <EmptyState message="Link an account in Settings to see your spending here." />
      </View>
    )
  }

  const first = data.expenseTiles[0]
    ? categorySelectionId('expense', data.expenseTiles[0].id)
    : data.incomeTiles[0]
      ? categorySelectionId('income', data.incomeTiles[0].id)
      : null
  const exists = (selection: string) => {
    const picked = parseCategorySelection(selection)
    return picked !== null && (picked.mode === 'expense' ? data.expenseTiles : data.incomeTiles).some((t) => t.id === picked.categoryId)
  }

  return (
    <>
      <Stack.Toolbar placement="right">
        {/* Not over one item's own page, where another account's filter could only empty it. */}
        {id && !twoPane ? null : accountFilter.button}
        {write.menu}
      </Stack.Toolbar>
      <MasterDetail
        tab="home"
        routeId={id}
        defaultId={first}
        exists={exists}
        emptyDetail="Nothing in this category this month"
        listRef={listRef}
        refreshControl={refreshControl}
        renderList={(selectedId, select) => (
          <HomeList
            data={data}
            hasError={error != null}
            onDismissError={dismissError}
            selectedId={selectedId}
            onSelect={select}
          />
        )}
        renderDetail={(selection) => <CategoryDetail data={data} selection={selection} />}
      />
      {accountFilter.sheet}
      {write.sheet}
    </>
  )
}
