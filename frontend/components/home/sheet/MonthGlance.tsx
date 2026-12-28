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

/** How tall each card's picture is, and how wide the ring. */
const PICTURE = 104
const STROKE = 14
const COLUMN = 44
/** A line for the month's name under its column. */
const NAME = 16
const COLUMN_HEIGHT = PICTURE - NAME - 4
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
  const caption = rate == null ? 'No income' : `${wholeDollars(Math.abs(income - expense), isMasked)} ${rate < 0 ? 'over' : 'kept'}`
  const arc = (to: number) => arcPath(PICTURE / 2, PICTURE / 2, (PICTURE - STROKE) / 2, -90, -90 + 360 * to)
  return (
    <Tile title="Savings" caption={caption} accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income. ${caption}`}>
      <View className="items-center justify-center" style={{ width: PICTURE, height: PICTURE }}>
        <Svg width={PICTURE} height={PICTURE} style={{ position: 'absolute' }}>
          <Path d={arc(1)} fill="none" stroke={rate == null ? colors.surfaceRaised : hexToRgba(color, 0.15)} strokeWidth={STROKE} />
          {share > 0 ? <Path d={arc(share)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" /> : null}
        </Svg>
        {/* A rate past −100% is written out longer than the ring has room for at full size. */}
        <Text style={[newTabsType.small, TABULAR, { color: colors.textPrimary }, figure.length > 5 ? { fontSize: 15 } : null]} numberOfLines={1}>
          {figure}
        </Text>
      </View>
    </Tile>
  )
}

/** Last month to the same day, then this one, as two columns. This one is teal while it's the shorter, amber once it isn't. */
function SpendingTile({ month, comparison }: { month: YearMonth; comparison: MonthComparison }) {
  const { isMasked } = useAmountsMasked()
  const previousName = monthName(shiftMonth(month, -1))
  const spent = comparison.current.at(-1)?.total ?? 0
  const before = totalThrough(comparison.previous, comparison.current.at(-1)?.day ?? 0)
  const hasBefore = (comparison.previous.at(-1)?.total ?? 0) > 0
  const gap = spent - before
  const isLevel = Math.abs(gap) <= before * ABOUT_THE_SAME
  const highest = Math.max(spent, before, 1)
  const amount = wholeDollars(Math.abs(hasBefore ? gap : spent), isMasked)
  const caption = !hasBefore ? `${amount} spent` : isLevel ? 'About the same' : `${amount} ${gap < 0 ? 'less' : 'more'}`
  return (
    <Tile title="Spending" caption={caption} accessibilityLabel={`Spending. ${caption}${!hasBefore ? '' : isLevel ? ` as ${previousName}` : ` than ${previousName} by this day`}`}>
      <View className="flex-row items-end justify-center gap-2" style={{ height: PICTURE }}>
        {hasBefore ? <Column name={previousName} share={before / highest} color={colors.borderStrong} /> : null}
        <Column name={monthName(month)} share={spent / highest} color={hasBefore && gap > 0 && !isLevel ? colors.warning : colors.primary} />
      </View>
    </Tile>
  )
}

function Column({ name, share, color }: { name: string; share: number; color: string }) {
  return (
    <View className="items-center gap-1">
      <View style={{ width: COLUMN, height: Math.max(4, share * COLUMN_HEIGHT), borderRadius: 10, backgroundColor: color }} />
      <Text className="font-sansMed text-xs text-textPrimary" style={{ lineHeight: NAME }}>
        {name.slice(0, 3)}
      </Text>
    </View>
  )
}

interface TileProps {
  title: string
  /** The one line under the picture. */
  caption: string
  accessibilityLabel: string
  /** The picture, PICTURE tall. */
  children: ReactNode
}

/** Both cards' layout, so the two weigh the same side by side. */
function Tile({ title, caption, accessibilityLabel, children }: TileProps) {
  return (
    <Widget grow accessibilityLabel={accessibilityLabel}>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View className="mt-2 items-center gap-3">
        {children}
        <Text className="font-sansSemi text-base text-textPrimary" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit>
          {caption}
        </Text>
      </View>
    </Widget>
  )
}
