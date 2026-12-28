import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { TABULAR, Widget, WidgetRow } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { arcPath } from '@/lib/charts/arc'
import { wholeDollars } from '@/lib/format/money'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'
import { monthName, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

const RING = 100
const STROKE = 13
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
 * How much was kept, and spending against last month: a white card each, titled like the ones round them.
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

/** The share of income kept, round a ring in green; or in rose, by how far spending went past it. */
function SavedTile({ income, expense }: { income: number; expense: number }) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  const color = rate != null && rate < 0 ? colors.expense : colors.income
  const share = Math.min(1, Math.abs(rate ?? 0))
  const figure = rate == null ? '—' : formatSavingsRate(rate)
  const caption = rate == null ? 'No income yet' : `${wholeDollars(Math.abs(income - expense), isMasked)} ${rate < 0 ? 'over' : 'kept'}`
  const arc = (to: number) => arcPath(RING / 2, RING / 2, (RING - STROKE) / 2, -90, -90 + 360 * to)
  return (
    <Tile title="Savings" accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income. ${caption}`}>
      <View className="flex-1 items-center justify-between gap-2 pt-1">
        <View className="items-center justify-center" style={{ width: RING, height: RING }}>
          <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
            <Path d={arc(1)} fill="none" stroke={rate == null ? colors.surfaceRaised : hexToRgba(color, 0.15)} strokeWidth={STROKE} />
            {share > 0 ? <Path d={arc(share)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" /> : null}
          </Svg>
          {/* A rate past −100% is written out longer than the ring has room for at full size. */}
          <Text style={[newTabsType.small, TABULAR, { color: colors.textPrimary }, figure.length > 5 ? { fontSize: 15 } : null]} numberOfLines={1}>
            {figure}
          </Text>
        </View>
        <Text className="font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit>
          {caption}
        </Text>
      </View>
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
    <Tile title="Spending" accessibilityLabel={hasBefore && !isLevel ? `Spent ${value} ${label}` : `Spending. ${value} ${label}`}>
      <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
      <View className="mt-3 gap-1.5">
        <Bar name={monthName(month).slice(0, 3)} amount={wholeDollars(spent, isMasked)} share={spent / highest} color={color} />
        {hasBefore ? <Bar name={previousName.slice(0, 3)} amount={wholeDollars(before, isMasked)} share={before / highest} color={colors.textSecondary} /> : null}
      </View>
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

function Tile({ title, accessibilityLabel, children }: { title: string; accessibilityLabel: string; children: ReactNode }) {
  return (
    <Widget grow accessibilityLabel={accessibilityLabel}>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {children}
    </Widget>
  )
}
