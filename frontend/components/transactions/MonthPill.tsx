import { HeroSurfaceContext } from '@/components/ui/HeroGlass'
import { shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'
import { MonthNavigator } from './MonthNavigator'

/** The month as a pill that opens the month picker, on a page without the mint hero. */
export function MonthPill({
  month,
  onMonthChange,
  availableMonths,
}: {
  month: YearMonth
  onMonthChange: (month: YearMonth) => void
  /** Months the picker lets you pick; see MonthNavigator. All of them when absent. */
  availableMonths?: Set<string>
}) {
  return (
    <HeroSurfaceContext.Provider value="plain">
      <MonthNavigator
        variant="pill"
        month={month}
        onPrevious={() => onMonthChange(shiftMonth(month, -1))}
        onNext={() => onMonthChange(shiftMonth(month, 1))}
        onSelect={onMonthChange}
        availableMonths={availableMonths}
      />
    </HeroSurfaceContext.Provider>
  )
}
