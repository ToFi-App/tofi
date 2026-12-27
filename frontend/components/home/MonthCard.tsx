import { useMemo } from 'react'
import { Text, View, type LayoutChangeEvent } from 'react-native'
import { CalendarCell } from '@/components/transactions/CalendarCell'
import { colors, shadow } from '@/constants/theme'
import { formatMaskableAmount } from '@/lib/format/money'
import type { MonthAggregate } from '@/lib/transactions/aggregateMonth'
import type { CalendarShade, DayActivity, DayHeat, DaySquare } from '@/lib/transactions/daySquares'
import type { YearMonth } from '@/lib/transactions/filterByMonth'

/** Shared empty values, so a quiet day passes the same objects every render. */
const NO_SQUARES: DaySquare[] = []
const NO_HEAT: DayHeat = { tone: 'expense', intensity: 0 }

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
  onLayout?: (event: LayoutChangeEvent) => void
}

/**
 * The Calendar's month: a card like the day cards below it, lifted by the same shadow so it holds its
 * own on a white page, with each day shaded by what it spent and the month's totals at its foot.
 */
export function MonthCard({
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
  onLayout,
}: MonthCardProps) {
  const days = useMemo(() => daysOf(month), [month])
  const firstWeekday = new Date(month.year, month.month - 1, 1).getDay()

  return (
    <View className="mx-5 mb-4 rounded-xl bg-surface p-3" style={shadow.sm} onLayout={onLayout}>
      <View className="mb-1 flex-row">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <Text key={day} className="text-center font-sansMed text-xs text-textMuted" style={{ width: '14.28%' }}>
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
              isMasked={isMasked}
            />
          </View>
        ))}
      </View>

      <View className="mt-3 border-t px-2 pt-3" style={{ borderColor: colors.border }}>
        <TotalsRow income={totalIncome} expenses={totalExpense} isMasked={isMasked} />
      </View>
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
