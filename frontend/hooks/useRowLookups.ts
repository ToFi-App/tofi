import { useCallback } from 'react'
import { colors } from '@/constants/theme'
import type { RowCategory, RowGroup } from '@/components/transactions/DayGroupedTransactions'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'

/** What DayGroupedTransactions asks about each row's category. Stable while the categories are, so its memo holds. */
export function useRowLookups(categoryById: Map<string, Category>) {
  const categoryFor = useCallback(
    (item: FeedItem): RowCategory => {
      const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
      return { name: category?.name ?? 'Uncategorized', color: category?.color ?? colors.textMuted, icon: category?.icon ?? null }
    },
    [categoryById],
  )
  const reimbursementCategoryNameFor = useCallback(
    (item: FeedItem) => (item.reimbursementCategoryId ? (categoryById.get(item.reimbursementCategoryId)?.name ?? null) : null),
    [categoryById],
  )
  return { categoryFor, reimbursementCategoryNameFor }
}

/** The group pill on a row, or null. Stable while groups don't change, for the same reason. */
export function useGroupFor() {
  const { groupIdByItem, groupById } = useTransactionGroups()
  return useCallback(
    (item: FeedItem): RowGroup | null => {
      const groupId = groupIdByItem.get(item.id)
      const group = groupId ? groupById.get(groupId) : undefined
      return group ? { id: group.id, name: group.name, color: group.color } : null
    },
    [groupIdByItem, groupById],
  )
}
