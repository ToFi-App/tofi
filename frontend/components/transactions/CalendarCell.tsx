import { memo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors } from '@/constants/theme'
import { MASKED_AMOUNT, shortDollars } from '@/lib/format/money'
import { figureWidth } from '@/lib/home/fitScale'
import type { CalendarShade, DayHeat, DaySquare } from '@/lib/transactions/daySquares'
import { DayShade } from './DayShade'
import { haptics } from '@/lib/ui/haptics'

const AMOUNT_SIZE = 9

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
  /** The room an amount has, where the day may be too narrow for one with cents: it's then shortened to fit. */
  amountRoom?: number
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
  amountRoom,
  isMasked,
}: CalendarCellProps) {
  // The redesigned month lets a little of the hills through (MonthCard).
  const isSeeThrough = usePageTint() != null
  const amountColor = netAmount == null ? colors.textMuted : netAmount < 0 ? colors.income : colors.expense
  const amount = netAmount == null ? '' : `$${Math.abs(netAmount).toFixed(netAmount > 999 ? 0 : 2)}`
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
        borderRadius: 8,
        borderWidth: 1.5,
        borderColor: isSelected ? colors.textSecondary : 'transparent',
        marginHorizontal: 1,
        marginVertical: 1,
      }}
    >
      {isSeeThrough ? (
        // White under the shade, or it takes on the hills behind. A point wider than the day, which clips it:
        // the shade's drawing can round down and leave a line of the white showing at the right.
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { right: -1, backgroundColor: netAmount != null ? colors.surface : undefined }]}>
          <DayShade id={`day-${dateKey}`} squares={squares} heat={heat} mode={shadeMode} />
        </View>
      ) : (
        <DayShade id={`day-${dateKey}`} squares={squares} heat={heat} mode={shadeMode} />
      )}
      <Text
        className="font-sansMed text-sm"
        style={{
          color: dateColor,
          backgroundColor: isToday ? colors.expense : 'transparent',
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
        <Text className="font-sans" style={{ color: amountColor, fontSize: AMOUNT_SIZE, marginTop: 2 }}>
          {isMasked ? MASKED_AMOUNT : amountRoom != null && figureWidth(amount, AMOUNT_SIZE) > amountRoom ? shortDollars(Math.abs(netAmount)) : amount}
        </Text>
      ) : null}
    </Pressable>
  )
}

/** Memoized: 42 of these re-rendered on every sheet open before this. */
export const CalendarCell = memo(CalendarCellComponent)
