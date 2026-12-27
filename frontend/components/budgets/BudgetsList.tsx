import { Pressable, Text, View } from 'react-native'
import { SELECTED_ROW, borderRadius, colors, shadow } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useSelectedMonth } from '@/hooks/useSelectedMonth'
import { PageTitle } from '@/components/layout/Hero'
import { DetailBody } from '@/components/layout/MasterDetail'
import { MonthPill } from '@/components/transactions/MonthPill'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { ScrollingText } from '@/components/ui/ScrollingText'
import { budgetStatus, dailyAllowance } from '@/lib/budgets/budgetMath'
import { formatMaskableAmount } from '@/lib/format/money'
import { AddBudgetList } from './AddBudgetList'
import { BudgetPaceRing } from './BudgetPaceRing'
import { CategoryWell } from './BudgetRows'
import type { BudgetsData } from './BudgetsScreen'
import { PaceBar } from './PaceBar'
import { statusColor } from './statusColor'

/** Budgets' list pane: the month as a whole, then each budget with what's left of it. */
export function BudgetsList({
  data,
  selectedId,
  onSelect,
  onAdd,
}: {
  data: BudgetsData
  selectedId: string | null
  onSelect: (categoryId: string) => void
  onAdd: (categoryId: string) => void
}) {
  const [, setMonth] = useSelectedMonth()
  const { month, rows, elapsed, daysLeft } = data
  const totalBudget = rows.reduce((sum, row) => sum + row.budget.amount, 0)
  const totalSpent = rows.reduce((sum, row) => sum + row.spent, 0)

  return (
    <DetailBody gap={20}>
      <PageTitle title="Budgets" accessory={<MonthPill month={month} onMonthChange={setMonth} />} />
      {data.error ? (
        <ErrorBanner message="Something went wrong loading your budgets." onDismiss={data.dismissError} isLoadError />
      ) : null}
      {rows.length > 0 ? (
        <>
          <BudgetPaceRing
            totalBudget={totalBudget}
            totalSpent={totalSpent}
            elapsed={elapsed}
            daysLeft={daysLeft}
            dailyAllowance={dailyAllowance(totalBudget - totalSpent, month)}
            segments={rows
              .map(({ budget, category, spent }) => ({ id: budget.budgetId, name: category.name, color: category.color, spent }))
              .sort((a, b) => b.spent - a.spent)}
          />
          <View className="gap-2.5">
            {rows.map((row) => (
              <BudgetCard
                key={row.category.id}
                row={row}
                elapsed={elapsed}
                selected={row.category.id === selectedId}
                onPress={() => onSelect(row.category.id)}
              />
            ))}
          </View>
        </>
      ) : (
        <View className="gap-3">
          <Text className="font-sansSemi text-md text-textPrimary">Add a budget</Text>
          <AddBudgetList data={data} onPick={onAdd} />
        </View>
      )}
    </DetailBody>
  )
}

function BudgetCard({
  row: { budget, category, spent },
  elapsed,
  selected,
  onPress,
}: {
  row: BudgetsData['rows'][number]
  elapsed: number
  selected: boolean
  onPress: () => void
}) {
  const { isMasked } = useAmountsMasked()
  const left = budget.amount - spent
  const amount = formatMaskableAmount(Math.abs(left), isMasked)
  const side = left < 0 ? 'over' : 'left'
  const background = selected ? SELECTED_ROW : colors.surface
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${category.name}, ${amount} ${side}`}
      className="flex-row items-center gap-3.5 px-4 py-3.5 active:opacity-80"
      style={[shadow.sm, { borderRadius: borderRadius.lg, backgroundColor: background }]}
    >
      <CategoryWell category={category} />
      <View className="flex-1 gap-1.5">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <ScrollingText className="font-sansMed text-base text-textPrimary" fadeColor={background} pressProps={{ onPress }}>
              {category.name}
            </ScrollingText>
          </View>
          <Text className="font-sans text-base text-textPrimary" style={{ fontVariant: ['tabular-nums'] }}>
            <Text className="font-sansSemi">{amount}</Text> {side}
          </Text>
        </View>
        <PaceBar
          spent={spent}
          budget={budget.amount}
          elapsed={elapsed}
          color={statusColor(budgetStatus(spent, budget.amount, elapsed))}
          height={8}
        />
      </View>
    </Pressable>
  )
}
