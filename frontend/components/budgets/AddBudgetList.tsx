import { useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { BottomSheet, useSheetScroll } from '@/components/ui/BottomSheet'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { ShowAllRow } from '@/components/ui/ShowAllRow'
import { suggestBudgetAmount } from '@/lib/budgets/budgetMath'
import { BudgetRow, RowGroup, SuggestionChip } from './BudgetRows'
import type { BudgetsData } from './BudgetsScreen'

/**
 * The categories without a budget, each a tap from having one: those with spending behind them first,
 * with what they usually cost, and the rest behind one row.
 */
export function AddBudgetList({ data, onPick }: { data: BudgetsData; onPick: (categoryId: string) => void }) {
  const { categories, resolved, feed, month } = data
  const [showOthers, setShowOthers] = useState(false)
  const { suggested, others } = useMemo(() => {
    // Income-ish categories sink to the bottom by themselves: they have no net spend, and
    // categories carry no income/expense flag to filter on.
    const unbudgeted = categories
      .filter((c) => !resolved.has(c.id))
      .map((category) => ({ category, typical: suggestBudgetAmount(feed, category.id, month)?.amount ?? 0 }))
      .sort((a, b) => b.typical - a.typical || a.category.name.localeCompare(b.category.name))
    return { suggested: unbudgeted.filter((c) => c.typical > 0), others: unbudgeted.filter((c) => c.typical <= 0) }
  }, [categories, resolved, feed, month])

  // With nothing suggested the others are the only way in, so then they show.
  const shown = showOthers || suggested.length === 0 ? [...suggested, ...others] : suggested
  return (
    <View>
      <RowGroup>
        {shown.map(({ category, typical }, index) => (
          <BudgetRow
            key={category.id}
            category={category}
            isFirst={index === 0}
            onPress={() => onPick(category.id)}
            accessibilityLabel={typical > 0 ? `Budget ${category.name}, usually ${Math.round(typical)} a month` : `Budget ${category.name}`}
            trailing={<SuggestionChip amount={typical > 0 ? typical : null} color={category.color} />}
          />
        ))}
      </RowGroup>
      {shown.length < suggested.length + others.length ? (
        <ShowAllRow label={`${others.length} more categories`} onPress={() => setShowOthers(true)} />
      ) : null}
    </View>
  )
}

/** The same list in a sheet, for the header's plus. */
export function AddBudgetSheet({
  visible,
  onClose,
  data,
  onPick,
}: {
  visible: boolean
  onClose: () => void
  data: BudgetsData
  onPick: (categoryId: string) => void
}) {
  const sheetScroll = useSheetScroll()
  return (
    <BottomSheet visible={visible} onClose={onClose} contentScroll={sheetScroll}>
      <SheetHeader title="Add a budget" onClose={onClose} />
      <ScrollView {...sheetScroll.scrollProps} contentContainerClassName="px-5 pb-8 pt-2">
        <AddBudgetList data={data} onPick={onPick} />
      </ScrollView>
    </BottomSheet>
  )
}
