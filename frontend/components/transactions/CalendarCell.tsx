import { memo } from 'react'
import { Pressable, Text } from 'react-native'
import { colors } from '@/constants/theme'
import { MASKED_AMOUNT, wholeDollars } from '@/lib/format/money'
import type { CalendarShade, DayHeat, DaySquare } from '@/lib/transactions/daySquares'
import { DayShade } from './DayShade'
import { usePageTint } from '@/components/widgets/PageTint'
import { haptics } from '@/lib/ui/haptics'

interface CalendarCellProps {
  /** Passed back to onPress so the grid can share one callback across all 42 cells. */
  dateKey: string
  day: number
  netAmount: number | null
  hasReimbursement: boolean
  isToday: boolean
  isSelected: boolean
  onPress: (dateKey: string) => void
  /** The day's spending by category, largest first (see daySquares) — blended into its shade. */
  squares: DaySquare[]
  /** The cell's heat shade: the day's net direction and strength (see dayHeat). */
  heat: DayHeat
  /** How the calendar shades its days (Settings), read once by the grid like isMasked. */
  shadeMode: CalendarShade
  /** The app-wide hide toggle, read once by the grid rather than in each of the 42 cells. */
  isMasked: boolean
}

function CalendarCellComponent({
  dateKey,
  day,
  netAmount,
  isToday,
  isSelected,
  onPress,
  squares,
  heat,
  shadeMode,
  isMasked,
}: CalendarCellProps) {
  // The redesign's days: rounder, whole dollars, and only money in is coloured, so a month of ordinary
  // spending doesn't read as a page of warnings.
  const isNew = usePageTint() != null
  const amountColor = netAmount == null ? colors.textMuted : netAmount < 0 ? colors.income : isNew ? colors.textPrimary : colors.expense
  const dateColor = isToday ? colors.textInverse : colors.textPrimary

  return (
    <Pressable
      onPress={() => {
        if (!isSelected) haptics.select()
        onPress(dateKey)
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      className="items-center justify-center py-2"
      style={{
        // The shade is DayShade, below. Selection is an outline rather than a fill, so it doesn't
        // hide the shade it sits on.
        overflow: 'hidden',
        borderRadius: isNew ? 14 : 8,
        borderWidth: isNew ? 2 : 1.5,
        borderColor: isSelected ? (isNew ? colors.textPrimary : colors.textSecondary) : 'transparent',
        marginHorizontal: isNew ? 2 : 1,
        marginVertical: isNew ? 2 : 1,
        minHeight: isNew ? 52 : undefined,
        paddingVertical: isNew ? 4 : undefined,
      }}
    >
      <DayShade id={`day-${dateKey}`} squares={squares} heat={heat} mode={shadeMode} />
      <Text
        className={isNew ? (netAmount != null || isToday ? 'font-sansSemi text-base' : 'font-sans text-base') : 'font-sansMed text-sm'}
        style={{
          color: dateColor,
          backgroundColor: isToday ? (isNew ? colors.primary : colors.expense) : 'transparent',
          borderRadius: 12,
          overflow: 'hidden',
          width: 24,
          height: 24,
          lineHeight: 24,
          textAlign: 'center',
        }}
      >
        {day}
      </Text>
      {netAmount != null ? (
        <Text
          className={isNew ? 'font-sansMed text-xs' : 'font-sans'}
          style={isNew ? { color: amountColor } : { color: amountColor, fontSize: 9, marginTop: 2 }}
          numberOfLines={isNew ? 1 : undefined}
          adjustsFontSizeToFit={isNew}
        >
          {isNew
            ? wholeDollars(Math.abs(netAmount), isMasked)
            : isMasked
              ? MASKED_AMOUNT
              : `$${Math.abs(netAmount).toFixed(netAmount > 999 ? 0 : 2)}`}
        </Text>
      ) : null}
    </Pressable>
  )
}

/** Memoized: 42 of these re-rendered on every sheet open before this. */
export const CalendarCell = memo(CalendarCellComponent)
