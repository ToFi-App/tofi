import { useCallback, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { colors } from '@/constants/theme'
import { ShowAllRow } from '@/components/ui/ShowAllRow'
import { groupByDay } from '@/lib/transactions/groupByDay'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'
import { DayGroupedTransactions } from './DayGroupedTransactions'
import { useTransactionEditorActions } from './TransactionEditorProvider'

/** Days shown at first, and added by each tap. A card can have years of rows, and a pane draws all it's given. */
const FIRST_DAYS = 12
const MORE_DAYS = 30

/** A long list of transactions by day, the latest first and more a tap away. */
export function RecentTransactions({
  items,
  categoryById,
  emptyLabel,
}: {
  items: FeedItem[]
  categoryById: Map<string, Category>
  emptyLabel: string
}) {
  const { openTransaction } = useTransactionEditorActions()
  const [dayLimit, setDayLimit] = useState(FIRST_DAYS)
  const days = useMemo(() => groupByDay(items), [items])
  const shown = useMemo(() => days.slice(0, dayLimit).flatMap((day) => day.items), [days, dayLimit])
  const categoryFor = useCallback(
    (item: FeedItem) => {
      const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
      return { name: category?.name ?? 'Uncategorized', color: category?.color ?? colors.textMuted, icon: category?.icon ?? null }
    },
    [categoryById],
  )
  const paidBackName = useCallback(
    (item: FeedItem) => (item.reimbursementCategoryId ? (categoryById.get(item.reimbursementCategoryId)?.name ?? null) : null),
    [categoryById],
  )

  return (
    <View>
      <Text className="mb-3 font-sansSemi text-md text-textPrimary" accessibilityRole="header">
        Transactions
      </Text>
      {items.length === 0 ? (
        <Text className="font-sans text-base text-textPrimary">{emptyLabel}</Text>
      ) : (
        <DayGroupedTransactions
          items={shown}
          categoryFor={categoryFor}
          reimbursementCategoryNameFor={paidBackName}
          onItemPress={openTransaction}
        />
      )}
      {days.length > dayLimit ? <ShowAllRow label="Show more" onPress={() => setDayLimit((n) => n + MORE_DAYS)} /> : null}
    </View>
  )
}
