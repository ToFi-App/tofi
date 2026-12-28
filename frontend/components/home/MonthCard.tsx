import { memo, useMemo } from 'react'
import { Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native'
import { CalendarCell } from '@/components/transactions/CalendarCell'
import { CountUp } from '@/components/ui/CountUp'
import { FrostShadow } from '@/components/widgets/FrostShadow'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, fontSize, newTabs, shadow } from '@/constants/theme'
import { formatMaskableAmount, shortDollars } from '@/lib/format/money'
import { figureWidth } from '@/lib/home/fitScale'
import type { MonthAggregate } from '@/lib/transactions/aggregateMonth'
import type { CalendarShade, DayActivity, DayHeat, DaySquare } from '@/lib/transactions/daySquares'
import type { YearMonth } from '@/lib/transactions/filterByMonth'

/** Shared empty values, so a quiet day passes the same objects every render. */
const NO_SQUARES: DaySquare[] = []
const NO_HEAT: DayHeat = { tone: 'expense', intensity: 0 }

/** A day's margins and border, either side of its amount. */
const DAY_EDGES = 5
/** Between a total and the one before it. */
const TOTAL_INSET = 12

/** A month's days, first to last. */
export function daysOf({ year, month }: YearMonth): Array<{ day: number; dateKey: string }> {
  return Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => ({
    day: i + 1,
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
  }))
}

interface MonthCardProps {
  month: YearMonth
  spendByDay: MonthAggregate['spendByDay']
  dayActivity: Map<string, DayActivity>
  totalIncome: number
  totalExpense: number
  todayKey: string
  selectedDate: string | null
  onDatePress: (dateKey: string) => void
  shadeMode: CalendarShade
  isMasked: boolean
  /** Where the card ends, down the page it's on, given back with `cardKey` so months can share one callback. */
  onCardEnd?: (cardKey: number, y: number) => void
  cardKey?: number
}

/**
 * The Calendar's month: a card like the day cards below it, lifted by the same shadow so it holds its
 * own on a white page, with each day shaded by what it spent and the month's totals at its foot. With
 * new-tabs on it's nearly white, with a little of the page's hills coming through.
 */
function MonthCardComponent({
  month,
  spendByDay,
  dayActivity,
  totalIncome,
  totalExpense,
  todayKey,
  selectedDate,
  onDatePress,
  shadeMode,
  isMasked,
  onCardEnd,
  cardKey = 0,
}: MonthCardProps) {
  const isNew = usePageTint() != null
  const onLayout = onCardEnd
    ? ({ nativeEvent: { layout } }: LayoutChangeEvent) => onCardEnd(cardKey, layout.y + layout.height)
    : undefined
  // Inside the card, past the page's sides and its own.
  const inside = useWindowDimensions().width - 20 * 2 - 12 * 2
  const days = useMemo(() => daysOf(month), [month])
  const firstWeekday = new Date(month.year, month.month - 1, 1).getDay()

  const contents = (
    <>
      <View className="mb-1 flex-row">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <Text key={day} className={`text-center font-sansMed text-xs ${isNew ? 'text-textSecondary' : 'text-textMuted'}`} style={{ width: '14.28%' }}>
            {day}
          </Text>
        ))}
      </View>
      <View className="flex-row flex-wrap">
        {Array.from({ length: firstWeekday }, (_, i) => (
          <View key={`empty-${i}`} style={{ width: '14.28%' }} />
        ))}
        {days.map(({ day, dateKey }) => (
          <View key={dateKey} style={{ width: '14.28%' }}>
            <CalendarCell
              day={day}
              netAmount={spendByDay.get(dateKey)?.net ?? null}
              hasReimbursement={spendByDay.get(dateKey)?.hasReimbursement ?? false}
              isToday={dateKey === todayKey}
              isSelected={dateKey === selectedDate}
              dateKey={dateKey}
              onPress={onDatePress}
              squares={dayActivity.get(dateKey)?.squares ?? NO_SQUARES}
              heat={dayActivity.get(dateKey)?.heat ?? NO_HEAT}
              shadeMode={shadeMode}
              amountRoom={isNew ? inside / 7 - DAY_EDGES : undefined}
              isMasked={isMasked}
            />
          </View>
        ))}
      </View>

      <View className={isNew ? 'mx-1 mt-1 border-t pt-2.5' : 'mt-3 border-t px-2 pt-3'} style={{ borderColor: colors.border }}>
        {isNew ? (
          <CountUp value={totalIncome}>
            {(income) => (
              <CountUp value={totalExpense}>
                {(expenses) => <MonthTotals income={income} expenses={expenses} width={inside - 8} isMasked={isMasked} />}
              </CountUp>
            )}
          </CountUp>
        ) : (
          <TotalsRow income={totalIncome} expenses={totalExpense} isMasked={isMasked} />
        )}
      </View>
    </>
  )

  if (isNew) {
    return (
      <View className="mx-5 mb-4" onLayout={onLayout}>
        <View style={[newTabs.frost, { borderRadius: newTabs.widgetRadius, padding: 12 }]}>
          <FrostShadow radius={newTabs.widgetRadius} />
          {contents}
        </View>
      </View>
    )
  }
  return (
    <View className="mx-5 mb-4 rounded-xl bg-surface p-3" style={shadow.sm} onLayout={onLayout}>
      {contents}
    </View>
  )
}

/** Memoized: the months beside the one on screen are drawn too, and turning to one mustn't draw any of them again. */
export const MonthCard = memo(MonthCardComponent)

/**
 * The redesign's totals under the month, in the transaction rows' type: out to both edges of the card, with the middle
 * one centred. All three shorten together where one of them wouldn't fit, so they still compare.
 */
export function MonthTotals({ income, expenses, width, isMasked }: { income: number; expenses: number; width: number; isMasked: boolean }) {
  const { fontScale } = useWindowDimensions()
  const totals = [
    { label: 'Income', amount: income, color: colors.income },
    { label: 'Expenses', amount: expenses, color: colors.expense },
    { label: 'Balance', amount: income - expenses, color: colors.textPrimary },
  ]
  const room = (width / totals.length - TOTAL_INSET) / fontScale
  const isShort = totals.some(({ amount }) => figureWidth(formatMaskableAmount(amount, false), fontSize.base) > room)
  return (
    <View className="flex-row px-1">
      {totals.map(({ label, amount, color }, i) => {
        const text = formatMaskableAmount(amount, isMasked)
        return (
          <View
            key={label}
            className="gap-0.5"
            style={{ flex: 1, alignItems: (['flex-start', 'center', 'flex-end'] as const)[i] }}
            accessible
            accessibilityLabel={`${label} ${text}`}
          >
            <Text className="font-sansMed text-xs text-textSecondary">{label}</Text>
            <Text className="font-sansSemi text-base" style={{ color, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
              {isShort ? shortDollars(amount, isMasked) : text}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

/** Income, expenses and what's left, side by side: under the Calendar's month and on a group's page. */
export function TotalsRow({ income, expenses, isMasked = false }: { income: number; expenses: number; isMasked?: boolean }) {
  return (
    <View className="flex-row justify-between">
      <View className="items-start">
        <Text className="font-sansMed text-xs text-textPrimary">Income</Text>
        <Text className="font-display text-md text-income">{formatMaskableAmount(income, isMasked)}</Text>
      </View>
      <View className="items-center">
        <Text className="font-sansMed text-xs text-textPrimary">Expenses</Text>
        <Text className="font-display text-md text-expense">{formatMaskableAmount(expenses, isMasked)}</Text>
      </View>
      <View className="items-end">
        <Text className="font-sansMed text-xs text-textPrimary">Balance</Text>
        <Text className="font-display text-md text-textPrimary">{formatMaskableAmount(income - expenses, isMasked)}</Text>
      </View>
    </View>
  )
}
