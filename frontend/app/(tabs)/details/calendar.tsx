import { useState } from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { pageBackdrop } from '@/constants/theme'
import { useAccounts } from '@/hooks/useAccounts'
import { MonthCalendar } from '@/components/home/MonthCalendar'
import { MonthHeader } from '@/components/home/MonthHeader'
import { useAccountFilterButton } from '@/components/layout/useAccountFilterButton'
import { useWriteMenu } from '@/components/layout/useWriteMenu'
import { useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { useSelectedAccountFilter } from '@/hooks/useSelectedAccountFilter'
import { PageBackdrop } from '@/components/ui/PageBackdrop'
import { CalendarFilterButton } from '@/components/transactions/CalendarFilterButton'
import { MaskGlassButton } from '@/components/ui/MaskGlassButton'
import { useCalendarFilter } from '@/hooks/useCalendarFilter'
import { activeFilterCount } from '@/lib/transactions/calendarFilter'

/**
 * The calendar, pushed from Details: the month day by day, every day shaded by what it spent, over
 * the list of what happened on each. Its month and account filter are the ones Home and Details use,
 * so every tab shows the same month. It adds a filter of its own (useCalendarFilter) beside the month,
 * and the hide toggle, since it has no headline figure to carry MaskToggle's eye.
 */
export default function CalendarTab() {
  const [month, setMonth] = useSelectedMonth()
  const [selectedAccountId, setSelectedAccountId] = useSelectedAccountFilter()
  const accounts = useAccounts()
  const [filter, setFilter] = useCalendarFilter()
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const { openGroup } = useTransactionEditorActions()
  const accountFilter = useAccountFilterButton(accounts.data ?? [], selectedAccountId, setSelectedAccountId)
  const write = useWriteMenu()

  const filterButton = (
    <View className="flex-row items-center gap-2">
      <CalendarFilterButton activeCount={activeFilterCount(filter)} onPress={() => setFilterSheetOpen(true)} />
      <MaskGlassButton />
    </View>
  )
  // A function, so MonthCalendar can hand the month picker the months its filter matches.
  const renderHeader = (availableMonths?: Set<string>) => (
    <MonthHeader month={month} onMonthChange={setMonth} leading={filterButton} availableMonths={availableMonths} />
  )

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }} edges={['top', 'left', 'right']}>
      <Stack.Toolbar placement="right">
        {accountFilter.button}
        {write.menu}
      </Stack.Toolbar>
      <PageBackdrop />
      <MonthCalendar
        month={month}
        selectedAccountId={selectedAccountId}
        onMonthChange={setMonth}
        renderHeader={renderHeader}
        filter={filter}
        onFilterChange={setFilter}
        filterSheetOpen={filterSheetOpen}
        onFilterSheetClose={() => setFilterSheetOpen(false)}
        filterButton={filterButton}
        onOpenGroup={openGroup}
      />
      {accountFilter.sheet}
      {write.sheet}
    </SafeAreaView>
  )
}
