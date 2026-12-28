import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { newTabs, pageBackdrop } from '@/constants/theme'
import { useAccounts } from '@/hooks/useAccounts'
import { MonthCalendar } from '@/components/home/MonthCalendar'
import { HomeHeader } from '@/components/home/HomeHeader'
import { useCreateFlow } from '@/components/groups/useCreateFlow'
import { HeroSurfaceContext } from '@/components/ui/HeroGlass'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { useSelectedAccountFilter } from '@/hooks/useSelectedAccountFilter'
import { PageBackdrop } from '@/components/ui/PageBackdrop'
import { PageTintContext } from '@/components/widgets/PageTint'
import { CalendarFilterButton } from '@/components/transactions/CalendarFilterButton'
import { MaskGlassButton } from '@/components/ui/MaskGlassButton'
import { useCalendarFilter } from '@/hooks/useCalendarFilter'
import { activeFilterCount } from '@/lib/transactions/calendarFilter'
import { useNewTabs } from '@/lib/featureFlags/newTabs'

/**
 * The Calendar tab: the month day by day, every day shaded by what it spent, over the list of what
 * happened on each. Its month and account filter are Home's (useSelectedMonth,
 * useSelectedAccountFilter), so the two tabs always show the same month — and its header is Home's
 * too (HomeHeader: the month pill centred, the account filter and "+" at the right), on the plain page
 * styling Home's Charts view uses. Calendar adds a filter of its own (useCalendarFilter, not shared
 * with Home): its button takes the header's left, which Calendar, having no view switch, leaves
 * free, so the account filter sits where it does on Home. The hide toggle sits beside it: Calendar has
 * no headline figure to carry MaskToggle's eye, and here it stays in reach in the collapsed bar too.
 *
 * Its "+" (useCreateFlow) is the app's one write button: New transaction or New group. Home has none.
 */
export default function CalendarTab() {
  const isNew = useNewTabs()
  const [month, setMonth] = useSelectedMonth()
  const [selectedAccountId, setSelectedAccountId] = useSelectedAccountFilter()
  const accounts = useAccounts()
  const [filter, setFilter] = useCalendarFilter()
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const create = useCreateFlow()

  const filterButton = (
    <View className="flex-row items-center gap-2">
      <CalendarFilterButton activeCount={activeFilterCount(filter)} onPress={() => setFilterSheetOpen(true)} />
      <MaskGlassButton />
    </View>
  )
  // A function, so MonthCalendar can hand the month picker the months its filter matches.
  const renderHeader = (availableMonths?: Set<string>) => (
    <HeroSurfaceContext.Provider value={isNew ? 'tinted' : 'plain'}>
      <HomeHeader
        month={month}
        onMonthChange={setMonth}
        accounts={accounts.data ?? []}
        selectedAccountId={selectedAccountId}
        onAccountChange={setSelectedAccountId}
        {...create.headerProps}
        filterButton={filterButton}
        availableMonths={availableMonths}
      />
    </HeroSurfaceContext.Provider>
  )

  return (
    <PageTintContext.Provider value={isNew ? 'calendar' : null}>
    <SafeAreaView style={{ flex: 1, backgroundColor: isNew ? newTabs.tints.calendar[0] : pageBackdrop.stops[0] }} edges={['top']}>
      {/* With new-tabs on, flat, in the colour the hills behind its header settle into. */}
      {isNew ? <View style={[StyleSheet.absoluteFill, { backgroundColor: newTabs.sheet }]} /> : <PageBackdrop />}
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
        onOpenGroup={create.openGroup}
      />
      {create.elements}
    </SafeAreaView>
    </PageTintContext.Provider>
  )
}
