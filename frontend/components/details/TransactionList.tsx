import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { useGroupFor, useRowLookups } from '@/hooks/useRowLookups'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { PageTitle } from '@/components/layout/Hero'
import { DetailBody } from '@/components/layout/MasterDetail'
import { DayGroupedTransactions } from '@/components/transactions/DayGroupedTransactions'
import { MonthPill } from '@/components/transactions/MonthPill'
import { TransactionEditorErrorBanner, useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { SearchField } from '@/components/ui/SearchField'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { searchFeed } from '@/lib/transactions/searchFeed'
import type { Category } from '@/types/domain'

/** Details' list pane: the month's transactions by day, narrowed by what's typed in the search box. */
export function TransactionList({
  items,
  categoryById,
  hasError,
  onDismissError,
  selectedId,
  onSelect,
}: {
  items: FeedItem[]
  categoryById: Map<string, Category>
  hasError: boolean
  onDismissError: () => void
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const [month, setMonth] = useSelectedMonth()
  const { openGroup } = useTransactionEditorActions()
  const { categoryFor, reimbursementCategoryNameFor } = useRowLookups(categoryById)
  const groupFor = useGroupFor()
  const [query, setQuery] = useState('')
  // The rows follow the typing a beat behind, so a long month never holds up the keyboard.
  const search = useDeferredValue(query)
  const shown = useMemo(() => searchFeed(items, search, (item) => categoryFor(item).name), [items, search, categoryFor])

  // Handed to every row, so it has to keep its identity (see TransactionRow's onPress).
  const latestSelect = useRef(onSelect)
  useEffect(() => {
    latestSelect.current = onSelect
  })
  const openItem = useCallback((item: FeedItem) => latestSelect.current(item.id), [])

  return (
    <DetailBody gap={16}>
      <PageTitle title="Details" accessory={<MonthPill month={month} onMonthChange={setMonth} />} />
      <SearchField value={query} onChangeText={setQuery} placeholder="Search this month" />
      {hasError ? (
        <ErrorBanner message="Something went wrong loading your data." onDismiss={onDismissError} isLoadError />
      ) : null}
      <TransactionEditorErrorBanner />
      {shown.length > 0 ? (
        <View>
          <DayGroupedTransactions
            items={shown}
            categoryFor={categoryFor}
            reimbursementCategoryNameFor={reimbursementCategoryNameFor}
            onItemPress={openItem}
            groupFor={groupFor}
            onGroupPress={openGroup}
            selectedId={selectedId}
          />
        </View>
      ) : (
        <Text className="py-6 text-center font-sans text-base text-textPrimary">
          {items.length === 0 ? 'No transactions this month' : `Nothing this month matches “${search.trim()}”`}
        </Text>
      )}
    </DetailBody>
  )
}
