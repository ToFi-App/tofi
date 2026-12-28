import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { TABULAR, Widget, WidgetRow } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { wholeDollars } from '@/lib/format/money'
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
  const caption = rate == null ? 'No income yet' : `${wholeDollars(Math.abs(income - expense), isMasked)} ${rate < 0 ? 'over' : 'kept'}`
  return (
    <Tile
      title="Savings"
      figure={rate == null ? '—' : formatSavingsRate(rate)}
      caption={caption}
      accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income. ${caption}`}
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

/** This month over last month to the same day, as two bars. This one is teal while it's the shorter, amber once it isn't. */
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
  // A long name doesn't fit half a small phone.
  const shortName = previousName.length > 5 ? previousName.slice(0, 3) : previousName
  const figure = !hasBefore ? wholeDollars(spent, isMasked) : isLevel ? 'Level' : wholeDollars(Math.abs(gap), isMasked)
  const against = isLevel ? 'with' : gap < 0 ? 'less than' : 'more than'
  return (
    <Tile
      title="Spending"
      figure={figure}
      caption={hasBefore ? `${against} ${shortName}` : 'spent'}
      accessibilityLabel={`Spending. ${figure} ${hasBefore ? `${against} ${previousName} by this day` : 'spent'}`}
    >
      <View style={{ gap: BAR_GAP }}>
        <Bar name={monthName(month)} share={spent / highest} color={isAhead ? colors.warning : colors.primary} ink={colors.textInverse} />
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
  figure: string
  caption: string
  accessibilityLabel: string
  /** The picture, as wide as the card and PICTURE tall. */
  children: ReactNode
}

/** Both cards' layout, everything from the title's edge, so the two weigh the same side by side. */
function Tile({ title, figure, caption, accessibilityLabel, children }: TileProps) {
  return (
    <Widget grow accessibilityLabel={accessibilityLabel}>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {figure}
      </Text>
      <Text className="font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1} adjustsFontSizeToFit>
        {caption}
      </Text>
      <View className="mt-3" style={{ height: PICTURE }}>
        {children}
      </View>
    </Widget>
  )
}
