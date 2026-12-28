import type { ReactNode } from 'react'
import { ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CategoryBlock } from '@/components/home/categories/CategoryBlock'
import { MonthTotal } from '@/components/home/categories/MonthTotal'
import type { GridTile } from '@/components/home/TileRows'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { HillsBackdrop } from '@/components/widgets/HillsBackdrop'
import { colors, heroGradient, newTabsType } from '@/constants/theme'
import type { MonthHills } from '@/hooks/useMonthHills'
import { packRows } from '@/lib/home/categoryTiles'
import { sizedRows, type Sized } from '@/lib/home/sizedRows'

/** The current look's grid: what's between blocks, and every one's height. */
const GAP = 10
const BLOCK_HEIGHT = 116
const PADDING = 20
/** The open hills between the total and the sheet, and how far the sheet rides up over them, as on Home. */
const HILLS = 64
const SHEET_OVERLAP = 24
const SHEET_RADIUS = 28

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
 * income, with the month's total over them, then a sheet with every category as a block.
 */
export function CategoriesPage({ isIncome, header, total, previousTotal, previousName, budgetLeft, tiles, hills }: CategoriesPageProps) {
  const { width } = useWindowDimensions()
  const column = (width - PADDING * 2 - GAP * 2) / 3
  // Income is one or two sources more often than a spread, so its blocks are all one width, as in the current look.
  const rows: Sized<GridTile>[][] = isIncome ? packRows(tiles).map((row) => row.map((tile) => ({ ...tile, columns: 1 }))) : sizedRows(tiles, total)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: heroGradient.stops[0] }} edges={['top']}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: colors.surface }} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* The sky's top colour above the page too, so pulling down stays on it. */}
        <View style={{ position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: heroGradient.stops[0] }} />
        <View style={{ paddingHorizontal: PADDING, paddingTop: 8, paddingBottom: HILLS + SHEET_OVERLAP, gap: 20 }}>
          <HillsBackdrop {...hills} covered={SHEET_OVERLAP} isIncome={isIncome} isLow isFlat />
          {header}
          <MonthTotal title={isIncome ? 'Income' : 'Expenses'} total={total} previousTotal={previousTotal} previousName={previousName} budgetLeft={budgetLeft} />
        </View>
        {/* Runs on into the page, which is the same white. */}
        <View
          style={{
            marginTop: -SHEET_OVERLAP,
            paddingHorizontal: PADDING,
            paddingTop: 20,
            borderTopLeftRadius: SHEET_RADIUS,
            borderTopRightRadius: SHEET_RADIUS,
            backgroundColor: colors.surface,
          }}
        >
          <View className="justify-center" style={{ minHeight: 32 }}>
            <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
              {isIncome ? 'Where it came from' : 'Where it went'}
            </Text>
          </View>
          {tiles.length > 0 ? (
            <View className="mt-3" style={{ gap: GAP }}>
              {rows.map((row) => (
                <View key={row.map((tile) => tile.id).join('|')} className="flex-row" style={{ gap: GAP }}>
                  {row.map((tile) => (
                    <CategoryBlock
                      key={tile.id}
                      tile={tile}
                      share={total > 0 ? tile.spent / total : 0}
                      width={column * tile.columns + GAP * (tile.columns - 1)}
                      height={BLOCK_HEIGHT}
                    />
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <Text className="mt-1 font-sansMed text-base text-textSecondary">{isIncome ? 'No income this month' : 'No spending this month'}</Text>
          )}
        </View>
        <TabBarSpacer />
      </ScrollView>
    </SafeAreaView>
  )
}
