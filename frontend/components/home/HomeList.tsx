import { useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { heroGradient } from '@/constants/theme'
import type { useMonthCategories } from '@/hooks/useMonthCategories'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { Hero, Sheet } from '@/components/layout/Hero'
import { usePane } from '@/components/layout/MasterDetail'
import { MonthNavigator } from '@/components/transactions/MonthNavigator'
import { TransactionEditorErrorBanner } from '@/components/transactions/TransactionEditorProvider'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { HeroGlass } from '@/components/ui/HeroGlass'
import { SpendingComparison } from '@/components/visualizations/SpendingComparison'
import { sumMonthBudget } from '@/lib/budgets/budgetMath'
import { compareWithPreviousMonth } from '@/lib/budgets/monthComparison'
import { formatMaskableAmount } from '@/lib/format/money'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { categorySelectionId, parseCategorySelection, type CategoryMode } from '@/lib/transactions/categoryTransactions'
import { filterByMonth, shiftMonth } from '@/lib/transactions/filterByMonth'
import { BudgetLine } from './BudgetLine'
import { MonthHeadline } from './MonthHeadline'
import { SavingsRate } from './SavingsRate'
import { TileRows, type GridTile } from './TileRows'
import { YearWrapBanner } from './YearWrapBanner'

export type HomeData = ReturnType<typeof useMonthCategories>

/** Home's list pane: the month's net on the mint hero, how it's going, then every category as a tile. */
export function HomeList({
  data,
  hasError,
  onDismissError,
  selectedId,
  onSelect,
}: {
  data: HomeData
  hasError: boolean
  onDismissError: () => void
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const router = useRouter()
  const { roomy } = usePane()
  const [, setMonth] = useSelectedMonth()
  const { month, accountFilteredFeed, resolvedBudgets, spendByCategory, elapsed, totalExpense, totalIncome } = data

  const monthBudget = useMemo(
    () => sumMonthBudget(resolvedBudgets, spendByCategory, elapsed),
    [resolvedBudgets, spendByCategory, elapsed],
  )
  // Last month's In and Out, for the savings rate's comparison when its tile is held.
  const previousTotals = useMemo(() => {
    const previous = aggregateMonth(filterByMonth(accountFilteredFeed, shiftMonth(month, -1)))
    return { income: previous.totalIncome, expense: previous.totalExpense }
  }, [accountFilteredFeed, month])
  const comparison = useMemo(() => compareWithPreviousMonth(accountFilteredFeed, month), [accountFilteredFeed, month])

  const openCharts = (page: 0 | 1) => router.push({ pathname: '/(tabs)/home/charts', params: { page: String(page) } })
  const picked = selectedId ? parseCategorySelection(selectedId) : null
  const section = (mode: CategoryMode, title: string, total: number, tiles: GridTile[]) =>
    tiles.length > 0 ? (
      <TileSection
        title={title}
        total={total}
        tiles={tiles}
        columns={roomy ? 4 : 3}
        selectedId={picked?.mode === mode ? picked.categoryId : null}
        onSelect={(categoryId) => onSelect(categorySelectionId(mode, categoryId))}
      />
    ) : null

  return (
    <>
      <Hero>
        <View className="flex-row items-center justify-between gap-2">
          <MonthNavigator
            variant="pill"
            month={month}
            onPrevious={() => setMonth(shiftMonth(month, -1))}
            onNext={() => setMonth(shiftMonth(month, 1))}
            onSelect={setMonth}
          />
          <View className="flex-row gap-2">
            <HeroPill label="Charts" onPress={() => openCharts(0)} />
            <HeroPill label="Cash flow" onPress={() => openCharts(1)} />
          </View>
        </View>
        {hasError ? (
          <ErrorBanner message="Something went wrong loading your data." onDismiss={onDismissError} isLoadError />
        ) : null}
        <MonthHeadline totalExpense={totalExpense} totalIncome={totalIncome} />
      </Hero>
      <Sheet>
        <TransactionEditorErrorBanner />
        {/* The year-end recap's way in, only while its feature flag is on. */}
        <YearWrapBanner />
        <View className="gap-3">
          <BudgetLine budget={monthBudget} onPress={() => router.navigate('/(tabs)/budgets')} />
          <View className="flex-row gap-3">
            <SavingsRate income={totalIncome} expense={totalExpense} previous={previousTotals} />
            <SpendingComparison month={month} comparison={comparison} />
          </View>
        </View>
        {section('expense', 'Expenses', totalExpense, data.expenseTiles)}
        {section('income', 'Income', totalIncome, data.incomeTiles)}
      </Sheet>
    </>
  )
}

function TileSection({
  title,
  total,
  ...rows
}: {
  title: string
  total: number
  tiles: GridTile[]
  columns: number
  selectedId: string | null
  onSelect: (categoryId: string) => void
}) {
  const { isMasked } = useAmountsMasked()
  return (
    <View className="gap-3">
      <View className="flex-row items-baseline justify-between">
        <Text className="font-sansSemi text-md text-textPrimary" accessibilityRole="header">
          {title}
        </Text>
        <Text className="font-sansSemi text-base text-textPrimary" style={{ fontVariant: ['tabular-nums'] }}>
          {formatMaskableAmount(total, isMasked)}
        </Text>
      </View>
      <TileRows {...rows} />
    </View>
  )
}

/** A white pill on the hero that leads to another page, beside the month's. */
function HeroPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4}>
      {({ pressed }) => (
        <HeroGlass
          style={{
            height: 36,
            borderRadius: 18,
            paddingLeft: 14,
            paddingRight: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 2,
            opacity: pressed ? 0.7 : 1,
          }}
        >
          <Text className="font-sansSemi text-sm" style={{ color: heroGradient.ink }}>
            {label}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={heroGradient.ink} />
        </HeroGlass>
      )}
    </Pressable>
  )
}
