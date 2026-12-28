import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { TABULAR, Widget, WidgetRow } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { wholeDollars } from '@/lib/format/money'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'
import { monthName, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

const BAR = 32
const BAR_RADIUS = 10
/** The category rows' tints: the row, and what fills it. */
const TRACK = 0.07
const FILLED = 0.26
/** Closer than this share of last month is "about the same". */
const ABOUT_THE_SAME = 0.02

interface MonthGlanceProps {
  month: YearMonth
  income: number
  expense: number
  comparison: MonthComparison
}

/**
 * How much was kept, and spending against last month: a card each, titled and filled in like the ones round them.
 * Neither opens anything, so neither has an arrow.
 */
export function MonthGlance({ month, income, expense, comparison }: MonthGlanceProps) {
  return (
    <WidgetRow>
      <SavedTile income={income} expense={expense} />
      <SpendingTile month={month} comparison={comparison} />
    </WidgetRow>
  )
}

/** What was kept, over what came in; or once spending is past the income, what went out over it, in rose. */
function SavedTile({ income, expense }: { income: number; expense: number }) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  if (rate == null) return <Tile title="Savings" value="—" label="No income yet" accessibilityLabel="Savings rate. No income yet this month" />
  const isShort = rate < 0
  const colored = isShort ? expense : income - expense
  const highest = Math.max(income, expense)
  return (
    <Tile
      title="Savings"
      value={isShort ? wholeDollars(expense - income, isMasked) : formatSavingsRate(rate)}
      label={isShort ? 'overspent' : 'of income kept'}
      accessibilityLabel={`Savings rate ${formatSavingsRate(rate, { spoken: true })} of income`}
    >
      <Bar name={isShort ? 'Out' : 'Kept'} amount={wholeDollars(colored, isMasked)} share={colored / highest} color={isShort ? colors.expense : colors.income} />
      <Bar name="In" amount={wholeDollars(income, isMasked)} share={income / highest} color={colors.textSecondary} />
    </Tile>
  )
}

/** This month's bar over last month's to the same day. Teal while it's the shorter, amber once it's the longer. */
function SpendingTile({ month, comparison }: { month: YearMonth; comparison: MonthComparison }) {
  const { isMasked } = useAmountsMasked()
  const previousName = monthName(shiftMonth(month, -1))
  // A long name doesn't fit half a small phone.
  const shortName = previousName.length > 5 ? previousName.slice(0, 3) : previousName
  const spent = comparison.current.at(-1)?.total ?? 0
  const before = totalThrough(comparison.previous, comparison.current.at(-1)?.day ?? 0)
  const hasBefore = (comparison.previous.at(-1)?.total ?? 0) > 0
  // From the whole dollars on the bars, so the three figures add up as they're read.
  const gap = Math.round(spent) - Math.round(before)
  const isLevel = Math.abs(gap) <= before * ABOUT_THE_SAME
  const highest = Math.max(spent, before, 1)
  const color = hasBefore && gap > 0 && !isLevel ? colors.warning : colors.primary

  const value = !hasBefore ? wholeDollars(spent, isMasked) : isLevel ? 'Level' : wholeDollars(Math.abs(gap), isMasked)
  const label = !hasBefore ? 'spent' : isLevel ? `with ${shortName}` : `${gap < 0 ? 'less' : 'more'} than ${shortName}`
  return (
    <Tile title="Spending" value={value} label={label} accessibilityLabel={hasBefore && !isLevel ? `Spent ${value} ${label}` : `Spending. ${value} ${label}`}>
      <Bar name={monthName(month).slice(0, 3)} amount={wholeDollars(spent, isMasked)} share={spent / highest} color={color} />
      {hasBefore ? <Bar name={previousName.slice(0, 3)} amount={wholeDollars(before, isMasked)} share={before / highest} color={colors.textSecondary} /> : null}
    </Tile>
  )
}

/** Drawn as the category rows are, small. */
function Bar({ name, amount, share, color }: { name: string; amount: string; share: number; color: string }) {
  return (
    <View className="justify-center overflow-hidden" style={{ height: BAR, borderRadius: BAR_RADIUS, backgroundColor: hexToRgba(color, TRACK) }}>
      <View className="absolute inset-y-0 left-0" style={{ width: `${share * 100}%`, borderRadius: BAR_RADIUS, backgroundColor: hexToRgba(color, FILLED) }} />
      <View className="flex-row items-center justify-between px-2.5">
        <Text className="font-sansMed text-xs text-textPrimary">{name}</Text>
        <Text className="font-sansSemi text-xs text-textPrimary" style={TABULAR}>
          {amount}
        </Text>
      </View>
    </View>
  )
}

interface TileProps {
  title: string
  value: string
  label: string
  accessibilityLabel: string
  /** Its bars. */
  children?: ReactNode
}

function Tile({ title, value, label, accessibilityLabel, children }: TileProps) {
  return (
    <Widget grow accessibilityLabel={accessibilityLabel}>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
      {children ? <View className="mt-3 gap-1.5">{children}</View> : null}
    </Widget>
  )
}
