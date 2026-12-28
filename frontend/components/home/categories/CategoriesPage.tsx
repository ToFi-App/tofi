import type { ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { CategoryBlock } from '@/components/home/categories/CategoryBlock'
import { MonthTotal } from '@/components/home/categories/MonthTotal'
import type { GridTile } from '@/components/home/TileRows'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { Widget } from '@/components/widgets/Widget'
import { colors, newTabs, newTabsType } from '@/constants/theme'
import { categoryBlocks } from '@/lib/home/categoryBlocks'

const GAP = 6

interface CategoriesPageProps {
  isIncome: boolean
  /** Back, and the month. */
  header: ReactNode
  total: number
  previousTotal: number
  previousName: string
  budget: Pick<MonthBudget, 'budget' | 'spent' | 'status'> | null
  tiles: GridTile[]
}

/** The Expenses and Income pages with new-tabs on: Home's sheet, carried on. The total, then every category as a block. */
export function CategoriesPage({ isIncome, header, total, previousTotal, previousName, budget, tiles }: CategoriesPageProps) {
  const rows = categoryBlocks(tiles.map((tile) => ({ id: tile.id, amount: tile.spent, tile })), total)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: newTabs.sheet }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, gap: 12 }}>
        <View className="mb-1">{header}</View>
        <MonthTotal title={isIncome ? 'Income' : 'Expenses'} total={total} previousTotal={previousTotal} previousName={previousName} budget={budget} />
        <Widget>
          <View className="justify-center" style={{ minHeight: 32 }}>
            <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
              {isIncome ? 'Where it came from' : 'Where it went'}
            </Text>
          </View>
          {rows.length > 0 ? (
            <View className="mt-2" style={{ gap: GAP }}>
              {rows.map(({ blocks, height, isLarge }) => (
                <View key={blocks[0].id} className="flex-row" style={{ gap: GAP }}>
                  {blocks.map(({ id, tile, amount }) => (
                    <CategoryBlock key={id} tile={tile} share={total > 0 ? amount / total : 0} height={height} isLarge={isLarge} />
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <Text className="mt-1 font-sansMed text-base text-textSecondary">{isIncome ? 'No income this month' : 'No spending this month'}</Text>
          )}
        </Widget>
        <TabBarSpacer />
      </ScrollView>
    </SafeAreaView>
  )
}
