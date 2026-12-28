import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { TABULAR, WidgetRow } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { wholeDollars } from '@/lib/format/money'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'
import { monthName, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

const HEIGHT = 152
const BAR = 28
/** The tints the category rows are drawn in: the tile, and what fills it. */
const PALE = 0.1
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
 * How much was kept, and spending against last month. Neither opens anything, so unlike the cards round them these
 * are flat colour with no shadow or arrow, and each tile is its own picture.
 */
export function MonthGlance({ month, income, expense, comparison }: MonthGlanceProps) {
  return (
    <WidgetRow>
      <SavedTile income={income} expense={expense} />
      <SpendingTile month={month} comparison={comparison} />
    </WidgetRow>
  )
}

/** Filled from the bottom by the share of income kept, in green; or in rose, by how far spending went past it. */
function SavedTile({ income, expense }: { income: number; expense: number }) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  if (rate == null) {
    return <Tile color={colors.textSecondary} value="—" label="No income yet" accessibilityLabel="Savings rate. No income yet this month" />
  }
  const isShort = rate < 0
  const color = isShort ? colors.expense : colors.income
  const kept = wholeDollars(Math.abs(income - expense), isMasked)
  return (
    <Tile
      color={color}
      level={Math.min(1, Math.abs(rate))}
      value={isShort ? kept : formatSavingsRate(rate)}
      label={isShort ? 'overspent' : 'saved'}
      accessibilityLabel={`Savings rate ${formatSavingsRate(rate, { spoken: true })} of income`}
    >
      {isShort ? null : (
        <Text className="font-sansSemi text-sm text-textPrimary" style={TABULAR} numberOfLines={1}>
          {kept} kept
        </Text>
      )}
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
    <Tile color={color} value={value} label={label} accessibilityLabel={hasBefore && !isLevel ? `Spent ${value} ${label}` : `Spending. ${value} ${label}`}>
      <View className="gap-1" style={{ marginHorizontal: -6, marginBottom: -4 }}>
        <Bar name={monthName(month)} amount={wholeDollars(spent, isMasked)} share={spent / highest} color={hexToRgba(color, FILLED)} />
        {hasBefore ? <Bar name={previousName} amount={wholeDollars(before, isMasked)} share={before / highest} color={hexToRgba(colors.textSecondary, 0.18)} /> : null}
      </View>
    </Tile>
  )
}

function Bar({ name, amount, share, color }: { name: string; amount: string; share: number; color: string }) {
  return (
    <View className="justify-center overflow-hidden" style={{ height: BAR, borderRadius: 10 }}>
      <View className="absolute inset-y-0 left-0" style={{ width: `${share * 100}%`, borderRadius: 10, backgroundColor: color }} />
      <View className="flex-row items-center justify-between px-2">
        <Text className="font-sansMed text-xs text-textPrimary">{name.slice(0, 3)}</Text>
        <Text className="font-sansSemi text-xs text-textPrimary" style={TABULAR}>
          {amount}
        </Text>
      </View>
    </View>
  )
}

interface TileProps {
  color: string
  /** How far up the tile is filled, 0 to 1. */
  level?: number
  value: string
  label: string
  accessibilityLabel: string
  /** At the foot of the tile. */
  children?: ReactNode
}

function Tile({ color, level = 0, value, label, accessibilityLabel, children }: TileProps) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      className="flex-1 justify-between overflow-hidden px-4 pb-3 pt-3"
      style={{ minHeight: HEIGHT, borderRadius: newTabs.widgetRadius, backgroundColor: hexToRgba(color, PALE) }}
    >
      {level > 0 ? <View className="absolute inset-x-0 bottom-0" style={{ height: `${level * 100}%`, backgroundColor: hexToRgba(color, FILLED) }} /> : null}
      <View>
        <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Text className="font-sansMed text-sm text-textPrimary" numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
      </View>
      {children}
    </View>
  )
}
