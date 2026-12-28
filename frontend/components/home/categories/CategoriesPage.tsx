import type { ReactNode } from 'react'
import { ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CategoryBlock } from '@/components/home/categories/CategoryBlock'
import { MonthTotal } from '@/components/home/categories/MonthTotal'
import type { GridTile } from '@/components/home/TileRows'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { HillsBackdrop } from '@/components/widgets/HillsBackdrop'
import { Widget } from '@/components/widgets/Widget'
import { colors, heroGradient, newTabs, newTabsType } from '@/constants/theme'
import type { MonthHills } from '@/hooks/useMonthHills'
import { packRows } from '@/lib/home/categoryTiles'

const GAP = 6
/** Every block's, as in the current look's grid. */
const BLOCK_HEIGHT = 116
const PADDING = 20
const CARD_PADDING = 16
/** The open hills between the total and the first card, and how far they run on behind it. */
const HILLS = 64
const BEHIND_CARD = 100

interface CategoriesPageProps {
  isIncome: boolean
  /** Back, and the month. */
  header: ReactNode
  total: number
  previousTotal: number
  previousName: string
  budgetLeft: number | null
  tiles: GridTile[]
  hills: MonthHills
}

/**
 * The Expenses and Income pages with new-tabs on: Home's sky and hills carried on, green for
 * income, with the month's total over them, then every category as a block.
 */
export function CategoriesPage({ isIncome, header, total, previousTotal, previousName, budgetLeft, tiles, hills }: CategoriesPageProps) {
  // Three columns, inside the page's sides and the card's; a category with a real share of the month takes two.
  const column = (useWindowDimensions().width - PADDING * 2 - CARD_PADDING * 2 - GAP * 2) / 3
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: heroGradient.stops[0] }} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: newTabs.sheet }} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* The sky's top colour above the page too, so pulling down stays on it. */}
        <View style={{ position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: heroGradient.stops[0] }} />
        <View style={{ paddingHorizontal: PADDING, paddingTop: 8, paddingBottom: HILLS + BEHIND_CARD, gap: 20 }}>
          <HillsBackdrop {...hills} covered={BEHIND_CARD} isIncome={isIncome} isLow isSettling />
          {header}
          <MonthTotal title={isIncome ? 'Income' : 'Expenses'} total={total} previousTotal={previousTotal} previousName={previousName} budgetLeft={budgetLeft} />
        </View>
        <View style={{ paddingHorizontal: PADDING, marginTop: -BEHIND_CARD }}>
          <Widget>
            <View className="justify-center" style={{ minHeight: 32 }}>
              <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
                {isIncome ? 'Where it came from' : 'Where it went'}
              </Text>
            </View>
            {tiles.length > 0 ? (
              <View className="mt-2" style={{ gap: GAP }}>
                {packRows(tiles).map((row) => (
                  <View key={row.map((tile) => tile.id).join('|')} className="flex-row" style={{ gap: GAP }}>
                    {row.map((tile) => (
                      <CategoryBlock
                        key={tile.id}
                        tile={tile}
                        share={total > 0 ? tile.spent / total : 0}
                        width={tile.wide ? column * 2 + GAP : column}
                        height={BLOCK_HEIGHT}
                      />
                    ))}
                  </View>
                ))}
              </View>
            ) : (
              <Text className="mt-1 font-sansMed text-base text-textSecondary">{isIncome ? 'No income this month' : 'No spending this month'}</Text>
            )}
          </Widget>
        </View>
        <TabBarSpacer />
      </ScrollView>
    </SafeAreaView>
  )
}
