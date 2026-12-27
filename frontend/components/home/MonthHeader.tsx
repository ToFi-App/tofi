import type { ReactNode } from 'react'
import { View } from 'react-native'
import { MonthNavigator } from '@/components/transactions/MonthNavigator'
import { HeroSurfaceContext } from '@/components/ui/HeroGlass'
import { shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

/**
 * The top row of a page pushed over a tab (Charts, Calendar): the month as a pill, centred on the row
 * itself, with the page's own controls at the left. Its other buttons are in the native header.
 */
export function MonthHeader({
  month,
  onMonthChange,
  leading,
  availableMonths,
}: {
  month: YearMonth
  onMonthChange: (month: YearMonth) => void
  leading?: ReactNode
  /** Months the month picker lets you pick; see MonthNavigator. All of them when absent. */
  availableMonths?: Set<string>
}) {
  return (
    <HeroSurfaceContext.Provider value="plain">
      <View className="flex-row items-center" style={{ minHeight: 36 }}>
        {leading}
        <View pointerEvents="box-none" className="absolute bottom-0 left-0 right-0 top-0 items-center justify-center">
          <MonthNavigator
            variant="pill"
            month={month}
            onPrevious={() => onMonthChange(shiftMonth(month, -1))}
            onNext={() => onMonthChange(shiftMonth(month, 1))}
            onSelect={onMonthChange}
            availableMonths={availableMonths}
          />
        </View>
      </View>
    </HeroSurfaceContext.Provider>
  )
}
