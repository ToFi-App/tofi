import { useState } from 'react'
import { View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { pageBackdrop } from '@/constants/theme'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useCategorySheet, useMonthCategories } from '@/hooks/useMonthCategories'
import { useSelectedAccountFilter } from '@/hooks/useSelectedAccountFilter'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { MonthHeader } from '@/components/home/MonthHeader'
import { useAccountFilterButton } from '@/components/layout/useAccountFilterButton'
import { CategoryDetailSheet } from '@/components/visualizations/CategoryDetailSheet'
import { MonthCharts } from '@/components/visualizations/MonthCharts'

/** The month as charts, pushed from Home's hero: by category, or its cash flow (page 1). */
export default function ChartsPage() {
  const params = useLocalSearchParams<{ page?: string }>()
  const [page, setPage] = useState(params.page === '1' ? 1 : 0)
  const [, setMonth] = useSelectedMonth()
  const [accountId, setAccountId] = useSelectedAccountFilter()
  const accounts = useAccounts()
  const categories = useCategories()
  const { feed, categoryById } = useTransactionFeed()
  const data = useMonthCategories()
  const sheet = useCategorySheet(data)
  const accountFilter = useAccountFilterButton(accounts.data ?? [], accountId, setAccountId)

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }} edges={['left', 'right']}>
      <Stack.Toolbar placement="right">{accountFilter.button}</Stack.Toolbar>
      <View className="px-5 pb-4 pt-2">
        <MonthHeader month={data.month} onMonthChange={setMonth} />
      </View>
      <MonthCharts
        monthFeed={data.monthFeed}
        categories={categories.data ?? []}
        spendByCategory={data.spendByCategory}
        incomeByCategory={data.incomeByCategory}
        totalExpense={data.totalExpense}
        totalIncome={data.totalIncome}
        month={data.month}
        onSegmentPress={sheet.openSegment}
        feed={feed}
        categoryById={categoryById}
        accounts={accounts.data ?? []}
        page={page}
        onPageChange={setPage}
      />
      <CategoryDetailSheet {...sheet.detail} feed={feed} />
      {accountFilter.sheet}
    </SafeAreaView>
  )
}
