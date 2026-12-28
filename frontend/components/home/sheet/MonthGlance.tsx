import type { ReactNode } from 'react'
import { Text, View, useWindowDimensions } from 'react-native'
import { CountUp } from '@/components/ui/CountUp'
import { TABULAR, Widget, WidgetRow } from '@/components/widgets/Widget'
import { colors, fontSize, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { shortDollars, wholeDollars } from '@/lib/format/money'
import { fitScale } from '@/lib/home/fitScale'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'
import { monthName, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

/** How tall each card's picture is: the rows of dots, or the two bars. */
const PICTURE = 66
const COLUMNS = 10
const ROWS = 5
const DOT_GAP = 4
const DOT = (PICTURE - DOT_GAP * (ROWS - 1)) / ROWS
const BAR_GAP = 6
const BAR = (PICTURE - BAR_GAP) / 2
/** Between a figure and its word. */
const WORD_GAP = 6
/** The sheet's sides and the gap between the two cards, then each card's own sides. */
const AROUND = 20 * 2 + 12
const CARD_PADDING = 16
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

/** The share of income kept, in green dots of 2% each; or in rose, how far spending went past it. */
function SavedTile({ income, expense }: { income: number; expense: number }) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  const color = rate != null && rate < 0 ? colors.expense : colors.income
  const share = Math.min(1, Math.abs(rate ?? 0))
  // One dot at least for anything at all, and never all of them for less than all.
  const filled = share === 0 ? 0 : share === 1 ? COLUMNS * ROWS : Math.min(COLUMNS * ROWS - 1, Math.max(1, Math.round(share * COLUMNS * ROWS)))
  return (
    <Tile
      title="Savings"
      // In dollars once it's over, as the budget is.
      value={rate == null ? 0 : rate < 0 ? expense - income : rate}
      format={(shown) => (rate == null ? '—' : rate < 0 ? shortDollars(shown, isMasked) : formatSavingsRate(shown))}
      caption={rate == null ? 'No income' : rate < 0 ? 'over' : 'kept'}
      accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income`}
    >
      <View style={{ gap: DOT_GAP }}>
        {Array.from({ length: ROWS }, (_, row) => (
          <View key={row} className="flex-row" style={{ gap: DOT_GAP }}>
            {Array.from({ length: COLUMNS }, (_, column) => (
              <View
                key={column}
                className="flex-1"
                style={{ height: DOT, borderRadius: DOT / 2, backgroundColor: row * COLUMNS + column < filled ? color : rate == null ? colors.surfaceRaised : hexToRgba(color, 0.15) }}
              />
            ))}
          </View>
        ))}
      </View>
    </Tile>
  )
}

/** This month over last month to the same day, as two bars. This one is green while it's the shorter, amber once it isn't. */
function SpendingTile({ month, comparison }: { month: YearMonth; comparison: MonthComparison }) {
  const { isMasked } = useAmountsMasked()
  const previousName = monthName(shiftMonth(month, -1))
  const spent = comparison.current.at(-1)?.total ?? 0
  const before = totalThrough(comparison.previous, comparison.current.at(-1)?.day ?? 0)
  const hasBefore = (comparison.previous.at(-1)?.total ?? 0) > 0
  const gap = spent - before
  const isLevel = Math.abs(gap) <= before * ABOUT_THE_SAME
  const highest = Math.max(spent, before, 1)
  const isAhead = hasBefore && gap > 0 && !isLevel
  const amount = hasBefore ? Math.abs(gap) : spent
  const direction = gap < 0 ? 'less' : 'more'
  return (
    <Tile
      title="Spending"
      value={amount}
      format={(shown) => (hasBefore && isLevel ? 'Level' : shortDollars(shown, isMasked))}
      // The bars name the months.
      caption={!hasBefore ? 'spent' : isLevel ? 'so far' : direction}
      accessibilityLabel={`Spending. ${hasBefore && isLevel ? 'Level' : wholeDollars(amount, isMasked)} ${!hasBefore ? 'spent' : `${isLevel ? 'with' : `${direction} than`} ${previousName} by this day`}`}
    >
      <View style={{ gap: BAR_GAP }}>
        <Bar name={monthName(month)} share={spent / highest} color={isAhead ? colors.warning : colors.income} ink={colors.textInverse} />
        {hasBefore ? <Bar name={previousName} share={before / highest} color={colors.borderStrong} ink={colors.textPrimary} /> : null}
      </View>
    </Tile>
  )
}

/** Below this share a bar is too short to hold its month's name, which then follows it. */
const NAME_FITS = 0.4

function Bar({ name, share, color, ink }: { name: string; share: number; color: string; ink: string }) {
  const isInside = share >= NAME_FITS
  const label = (
    <Text className="font-sansSemi text-xs" style={{ color: isInside ? ink : colors.textPrimary }}>
      {name.slice(0, 3)}
    </Text>
  )
  return (
    <View className="flex-row items-center gap-1.5" style={{ height: BAR }}>
      <View className="justify-center" style={{ width: `${share * 100}%`, minWidth: 4, height: BAR, borderRadius: 10, backgroundColor: color, paddingHorizontal: isInside ? 10 : 0 }}>
        {isInside ? label : null}
      </View>
      {isInside ? null : label}
    </View>
  )
}

interface TileProps {
  title: string
  /** The figure, and how it's written as it runs to a new one. */
  value: number
  format: (value: number) => string
  /** A word beside the figure. */
  caption: string
  accessibilityLabel: string
  /** The picture, as wide as the card and PICTURE tall. */
  children: ReactNode
}

/** Both cards' layout, everything from the title's edge, so the two weigh the same side by side. */
function Tile({ title, value, format, caption, accessibilityLabel, children }: TileProps) {
  const { width } = useWindowDimensions()
  const figure = format(value)
  const scale = fitScale({ figure, figureSize: newTabsType.figure.fontSize, word: caption, wordSize: fontSize.base, gap: WORD_GAP }, (width - AROUND) / 2 - CARD_PADDING * 2)
  return (
    <Widget grow accessibilityLabel={accessibilityLabel}>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View className="flex-row items-baseline" style={{ gap: WORD_GAP, height: newTabsType.figure.lineHeight }}>
        <CountUp value={value}>
          {(shown) => (
            <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary, fontSize: newTabsType.figure.fontSize * scale }]} numberOfLines={1}>
              {format(shown)}
            </Text>
          )}
        </CountUp>
        <Text className="font-sansMed text-textSecondary" style={{ fontSize: fontSize.base * scale }} numberOfLines={1}>
          {caption}
        </Text>
      </View>
      <View className="mt-3" style={{ height: PICTURE }}>
        {children}
      </View>
    </Widget>
  )
}
