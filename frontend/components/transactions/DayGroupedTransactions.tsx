import { memo, useMemo } from 'react'
import { View } from 'react-native'
import { DayGroupHeader } from './DayGroupHeader'
import { TransactionRow } from './TransactionRow'
import { FrostShadow } from '@/components/widgets/FrostShadow'
import { useFrost } from '@/components/widgets/PageTint'
import { colors, shadow } from '@/constants/theme'
import { groupByDay, daysHolding, type DayGroup } from '@/lib/transactions/groupByDay'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

/** How a row should present its category. Resolved by the caller, since the Transactions tab looks
 *  each row's category up while the category sheet already knows they all share one. */
export interface RowCategory {
  name: string
  color: string
  /** Icon slug; null when the item has no category, which renders the uncategorized fallback. */
  icon: string | null
}

/** The group a row is in, for its pill. */
export interface RowGroup {
  id: string
  name: string
  color: string
}

interface DayGroupedTransactionsProps {
  items: FeedItem[]
  categoryFor: (item: FeedItem) => RowCategory
  /** The category a reimbursement income leg paid back into, shown on that row. Defaults to none. */
  reimbursementCategoryNameFor?: (item: FeedItem) => string | null
  onItemPress: (item: FeedItem) => void
  /** The Transactions tab measures each day card to scroll its calendar to a tapped date. */
  onDayLayout?: (date: string, y: number, height: number) => void
  /**
   * Overrides the day card's own classes. Exists for onDayLayout's sake: onLayout reports y
   * relative to the immediate parent, so a caller that needs those offsets in scroll-content
   * coordinates cannot wrap this in a padding View and must inset the cards themselves.
   */
  cardClassName?: string
  /** The group pill for a row, or null for none. Absent everywhere but the Calendar tab. */
  groupFor?: (item: FeedItem) => RowGroup | null
  onGroupPress?: (groupId: string) => void
  /** Stops after the day that reaches this many rows, for a list drawn a part at a time. */
  maxRows?: number
}

/**
 * A feed rendered as one shadowed card per day, each headed by its IN/OUT split. Shared by the
 * Transactions tab and the category detail sheet, which had grown separate copies of the same
 * grouping loop and card chrome — and, as a result, different answers for the same day.
 *
 * Renders every row it is given, excluded ones included: a swept outflow or a transfer leg still
 * belongs in the list (greyed, badged) so the user can see and edit it. Only the header totals
 * filter, via dayTotals.
 *
 * Plain Views rather than a SectionList because both callers already sit inside a ScrollView, and
 * nesting a virtualized list in one breaks its windowing.
 */
function DayGroupedTransactionsComponent({ items, maxRows, ...card }: DayGroupedTransactionsProps) {
  // Kept, so a list that grows draws only the days it gains.
  const days = useMemo(() => groupByDay(items), [items])
  return (
    <>
      {(maxRows == null ? days : daysHolding(days, maxRows)).map((day) => (
        <DayCard key={day.date} day={day} {...card} />
      ))}
    </>
  )
}

const DayCard = memo(function DayCard({
  day,
  categoryFor,
  reimbursementCategoryNameFor,
  onItemPress,
  onDayLayout,
  cardClassName = 'mb-3 rounded-xl bg-surface px-4',
  groupFor,
  onGroupPress,
}: Omit<DayGroupedTransactionsProps, 'items' | 'maxRows'> & { day: DayGroup }) {
  const frost = useFrost()
  return (
    <View
      className={cardClassName}
      style={frost ?? shadow.sm}
      onLayout={onDayLayout ? (event) => onDayLayout(day.date, event.nativeEvent.layout.y, event.nativeEvent.layout.height) : undefined}
    >
      <FrostShadow />
      <DayGroupHeader date={day.date} items={day.items} />
      {day.items.map((item) => {
        const category = categoryFor(item)
        const group = groupFor?.(item) ?? null
        return (
          <View key={item.id} className="border-t" style={{ borderColor: colors.border }}>
            <TransactionRow
              item={item}
              categoryName={category.name}
              categoryColor={category.color}
              categoryIcon={category.icon}
              reimbursementCategoryName={reimbursementCategoryNameFor?.(item) ?? null}
              onPress={onItemPress}
              groupId={group?.id ?? null}
              groupName={group?.name ?? null}
              groupColor={group?.color ?? null}
              onGroupPress={onGroupPress}
            />
          </View>
        )
      })}
    </View>
  )
})

/**
 * Memoized, and the reason every callback prop above must be stable at the call site: this subtree
 * is a whole month of rows, and it sits as a sibling of the edit sheets. Without the memo, each of
 * the ten state changes a detail -> transfer -> detail round trip produces re-ran groupByDay and
 * rebuilt every row, on the JS thread, in the frame the sheet animation was trying to start.
 */
export const DayGroupedTransactions = memo(DayGroupedTransactionsComponent)
