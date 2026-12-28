import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { arcPath } from '@/lib/charts/arc'
import { wholeDollars } from '@/lib/format/money'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'
import { monthName, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

const SIZE = 52
const STROKE = 8
const RADIUS = (SIZE - STROKE) / 2
const COLUMN = 16
/** Closer than this share of last month is "about the same". */
const ABOUT_THE_SAME = 0.02

interface MonthGlanceProps {
  month: YearMonth
  income: number
  expense: number
  comparison: MonthComparison
}

/** Two quiet facts under the budget, each with a small picture: how much was kept, and spending against last month. */
export function MonthGlance({ month, income, expense, comparison }: MonthGlanceProps) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  const isShort = rate != null && rate < 0
  const savedColor = isShort ? colors.expense : colors.income
  const kept = Math.min(1, Math.abs(rate ?? 0))

  const previousName = monthName(shiftMonth(month, -1))
  const spent = comparison.current.at(-1)?.total ?? 0
  const before = totalThrough(comparison.previous, comparison.current.at(-1)?.day ?? 0)
  const hasBefore = (comparison.previous.at(-1)?.total ?? 0) > 0
  const gap = spent - before
  const isLevel = Math.abs(gap) <= before * ABOUT_THE_SAME
  const highest = Math.max(spent, before, 1)

  return (
    <View className="flex-row gap-3">
      <Glance
        label={rate == null ? 'No income yet' : isShort ? 'overspent' : 'saved'}
        value={rate == null ? '—' : isShort ? wholeDollars(expense - income, isMasked) : formatSavingsRate(rate)}
        accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income`}
      >
        <Svg width={SIZE} height={SIZE}>
          <Path d={arcPath(SIZE / 2, SIZE / 2, RADIUS, -90, 270)} fill="none" stroke={rate == null ? colors.surfaceRaised : hexToRgba(savedColor, 0.15)} strokeWidth={STROKE} />
          {kept > 0 ? <Path d={arcPath(SIZE / 2, SIZE / 2, RADIUS, -90, -90 + 360 * kept)} fill="none" stroke={savedColor} strokeWidth={STROKE} strokeLinecap="round" /> : null}
        </Svg>
      </Glance>
      <Glance
        value={!hasBefore ? wholeDollars(spent, isMasked) : isLevel ? 'Level' : wholeDollars(Math.abs(gap), isMasked)}
        label={!hasBefore ? 'spent' : isLevel ? `with ${previousName}` : `${gap < 0 ? 'less' : 'more'} than ${previousName}`}
        accessibilityLabel={
          !hasBefore
            ? `${wholeDollars(spent, isMasked)} spent`
            : isLevel
              ? `Spending about the same as ${previousName}`
              : `Spent ${wholeDollars(Math.abs(gap), isMasked)} ${gap < 0 ? 'less' : 'more'} than ${previousName}`
        }
      >
        {/* Last month to the same day, then this one. */}
        <View className="flex-row items-end gap-1" style={{ height: SIZE }}>
          {hasBefore ? <Column share={before / highest} color={colors.borderStrong} /> : null}
          <Column share={spent / highest} color={colors.primary} />
        </View>
      </Glance>
    </View>
  )
}

function Column({ share, color }: { share: number; color: string }) {
  return <View style={{ width: COLUMN, height: Math.max(3, share * SIZE), borderRadius: 5, backgroundColor: color }} />
}

function Glance({ value, label, accessibilityLabel, children }: { value: string; label: string; accessibilityLabel: string; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={accessibilityLabel} className="flex-1 flex-row items-center gap-3">
      {children}
      <View className="flex-1">
        <Text style={[newTabsType.small, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={2}>
          {label}
        </Text>
      </View>
    </View>
  )
}
