import { memo } from 'react'
import { Text, View } from 'react-native'
import { formatMaskableAmount } from '@/lib/format/money'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { formatDayLabel } from '@/lib/format/date'
import { dayTotals, type DayTotals } from '@/lib/transactions/dayTotals'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

interface DayGroupHeaderProps {
  date: string
  /** Every row under this header, excluded ones included — dayTotals decides what counts. */
  items: FeedItem[]
  /** Container classes, so a sticky SectionList header and a card header can share the markup. */
  className?: string
  /**
   * How the day's figures are reckoned, dayTotals unless a list says otherwise: a list of nothing
   * but transfers passes dayTransferTotals, or every day reads $0.00. A module-level function, so
   * the memo holds.
   */
  totalsFor?: (items: FeedItem[]) => DayTotals
}

/**
 * One day's header: the date on the left, its IN/OUT split on the right. The single place this
 * markup lives, so the Transactions tab, the account sheet and the category sheet can't drift
 * apart on what a day is worth — the category sheet previously showed one combined magnitude in
 * permanent grey, which read as "excluded" even on days that counted in full.
 *
 * A day where nothing counts shows a muted $0.00 rather than nothing at all: the rows are still
 * listed below (greyed, badged), and a blank header left it ambiguous whether they'd been counted.
 *
 * Pending money gets ONE figure after the settled ones, never folded into them: OUT stays what
 * the settled balances say, and a day of only pending charges reads "$131.16 pending" instead of
 * $0.00. It's the net of pending in and out, not both: a merchant's authorisation hold and its
 * reversal (Resy's -$1.29 / +$1.29) otherwise put two pending figures in the header for money
 * that never moved, and four figures crowd the date. It steps back below the settled figures —
 * regular weight, textMuted — since it's provisional; it used to be medium weight and so read
 * louder than the real OUT beside it.
 */
function DayGroupHeaderComponent({ date, items, className, totalsFor = dayTotals }: DayGroupHeaderProps) {
  const { income, expense, pendingIncome, pendingExpense } = totalsFor(items)
  // Rounded to the cent so a hold and its reversal cancel to exactly zero, not 1e-16.
  const pendingNet = Math.round((pendingExpense - pendingIncome) * 100) / 100
  const hasTotals = income > 0 || expense > 0 || pendingNet !== 0
  // Read here, not passed in, so every list with day headers honours the hide toggle.
  const { isMasked } = useAmountsMasked()
  const money = (amount: number) => formatMaskableAmount(amount, isMasked)

  return (
    <View className={className ?? 'flex-row items-center justify-between py-3'}>
      {/* Read here rather than passed in: threading a `now` prop through every list that renders a
          day header would churn five call sites to decide whether to print four characters, and
          this component is memoized on its props, so reading the clock does not add a render. */}
      <Text className="font-sansSemi text-sm text-textPrimary">{formatDayLabel(date, Date.now())}</Text>
      <View className="flex-row gap-3">
        {income > 0 ? <Text className="font-sans text-xs text-income">IN {money(income)}</Text> : null}
        {expense > 0 ? <Text className="font-sans text-xs text-expense">OUT {money(expense)}</Text> : null}
        {pendingNet !== 0 ? (
          <Text className="font-sans text-xs text-textMuted">
            {money(Math.abs(pendingNet))} pending{pendingNet < 0 ? ' in' : ''}
          </Text>
        ) : null}
        {hasTotals ? null : <Text className="font-sans text-xs text-textMuted">{money(0)}</Text>}
      </View>
    </View>
  )
}

/** Memoized alongside the rows it heads: `items` is stable while the day's grouping is. */
export const DayGroupHeader = memo(DayGroupHeaderComponent)
