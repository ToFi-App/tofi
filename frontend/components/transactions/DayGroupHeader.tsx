import { memo } from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors } from '@/constants/theme'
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

/** How far a busy day's figures may shrink to stay on the line beside the date. */
const FIGURES_MIN_SCALE = 0.75

/**
 * One day's header, on one line: the date on the left, its IN/OUT split on the right. The single
 * place this markup lives, so the Transactions tab, the account sheet and the category sheet can't
 * drift apart on what a day is worth.
 *
 * Kept to one line by spending less width rather than adding height: the date takes the short
 * weekday ("12/10 Thu"), and pending drops its word for the clock every pending row already
 * carries. Long amounts that still don't fit shrink the figures — never the date — rather than
 * colliding with it, as "IN $226.24 OUT $17.59 $36.40 pending" used to.
 *
 * A day where nothing counts shows a muted $0.00 rather than nothing at all: the rows are still
 * listed below (greyed, badged), and a blank header left it ambiguous whether they'd been counted.
 *
 * Pending money gets ONE figure after the settled ones, never folded into them: OUT stays what
 * the settled balances say, and a day of only pending charges still shows what's coming. It's the
 * net of pending in and out, not both: a merchant's authorisation hold and its reversal (Resy's
 * -$1.29 / +$1.29) otherwise put two pending figures in the header for money that never moved. It
 * carries a sign, as a row's amount does: "-" for a net charge, "+" for a net refund.
 */
function DayGroupHeaderComponent({ date, items, className, totalsFor = dayTotals }: DayGroupHeaderProps) {
  const { income, expense, pendingIncome, pendingExpense } = totalsFor(items)
  // Rounded to the cent so a hold and its reversal cancel to exactly zero, not 1e-16.
  const pendingNet = Math.round((pendingExpense - pendingIncome) * 100) / 100
  const hasTotals = income > 0 || expense > 0 || pendingNet !== 0
  // Read here, not passed in, so every list with day headers honours the hide toggle.
  const { isMasked } = useAmountsMasked()
  const money = (amount: number) => formatMaskableAmount(amount, isMasked)
  // The redesign writes the day's figures plainly: money in green with a plus, money out in the text colour.
  const isNew = usePageTint() != null
  const mono = isNew ? 'font-sansSemi' : 'font-mono'
  const outColor = isNew ? 'text-textPrimary' : 'text-expense'

  return (
    <View className={className ?? 'flex-row items-center justify-between py-3'}>
      {/* Read here rather than passed in: threading a `now` prop through every list that renders a
          day header would churn five call sites to decide whether to print four characters, and
          this component is memoized on its props, so reading the clock does not add a render. */}
      <Text className={`mr-3 font-sansSemi text-sm ${isNew ? 'text-textSecondary' : 'text-textPrimary'}`}>{formatDayLabel(date, Date.now(), 'short')}</Text>
      {hasTotals ? (
        // One Text, not a row of them, so adjustsFontSizeToFit shrinks every figure together and
        // the line keeps one size. Each label takes its amount's colour, so IN and OUT read as a pair.
        <Text
          className={`shrink font-sansMed text-textPrimary ${isNew ? 'text-sm' : 'text-xs'}`}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={FIGURES_MIN_SCALE}
        >
          {income > 0 ? (
            <>
              <Text className="text-income">{isNew ? '+' : 'IN '}</Text>
              <Text className={`${mono} text-income`}>{money(income)}</Text>
            </>
          ) : null}
          {income > 0 && expense > 0 ? '   ' : null}
          {expense > 0 ? (
            <>
              {isNew ? null : <Text className="text-expense">OUT </Text>}
              <Text className={`${mono} ${outColor}`}>{money(expense)}</Text>
            </>
          ) : null}
          {(income > 0 || expense > 0) && pendingNet !== 0 ? '   ' : null}
          {pendingNet !== 0 ? (
            <>
              <Ionicons name="time-outline" size={11} color={colors.textSecondary} />{' '}
              <Text className={`${mono} text-textSecondary`}>
                {isMasked ? '' : pendingNet < 0 ? '+' : '-'}
                {money(Math.abs(pendingNet))}
              </Text>
            </>
          ) : null}
        </Text>
      ) : (
        <Text className={`${mono} text-xs text-textMuted`}>{money(0)}</Text>
      )}
    </View>
  )
}

/** Memoized alongside the rows it heads: `items` is stable while the day's grouping is. */
export const DayGroupHeader = memo(DayGroupHeaderComponent)
