import { useEffect } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { statusColor } from '@/components/budgets/statusColor'
import { SectionTitle } from '@/components/home/sheet/SectionTitle'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'

const BAR = 28

interface BudgetProgressProps {
  budget: MonthBudget | null
  onPress: () => void
}

/**
 * The month's budgets, the largest thing on Home's sheet: what's left, over a bar of what's spent, with how that
 * stands against an even pace in words. Teal on track, amber ahead of pace, rose over. The way in to setting a
 * budget before there is one.
 */
export function BudgetProgress({ budget, onPress }: BudgetProgressProps) {
  const { isMasked } = useAmountsMasked()
  const spent = budget?.spent ?? 0
  const total = budget?.budget ?? 0
  const isOver = spent > total
  const elapsed = budget && budget.elapsed > 0 && budget.elapsed < 1 ? budget.elapsed : null
  const color = budget ? statusColor(budget.status) : colors.primary
  const pace = elapsed != null && !isOver ? total * elapsed - spent : null
  const paceLabel = pace == null ? null : `${wholeDollars(Math.abs(pace), isMasked)} ${pace < 0 ? 'over' : 'under'} today's pace`
  const figure = wholeDollars(Math.abs(total - spent), isMasked)
  const context = `${isOver ? 'over' : 'left of'} ${wholeDollars(total, isMasked)}`

  return (
    <View>
      <SectionTitle title="Budget" onPress={onPress} accessibilityLabel={budget ? 'Budget' : 'Set a monthly budget'} />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={budget ? `${figure} ${context}. ${wholeDollars(spent, isMasked)} spent${paceLabel ? `, ${paceLabel}` : ''}` : 'Set a monthly budget'}
        className="active:opacity-70"
      >
        {budget ? (
          // The context drops to its own line where a big budget leaves no room beside it.
          <View className="mt-1 flex-row flex-wrap items-baseline gap-x-2">
            <Text style={[newTabsType.hero, TABULAR, { color: isOver ? colors.expense : colors.textPrimary }]}>{figure}</Text>
            <Text style={[newTabsType.small, TABULAR, { color: colors.textSecondary }]}>{context}</Text>
          </View>
        ) : (
          <Text className="mt-1" style={[newTabsType.title, { color: colors.textPrimary }]}>
            Set a budget
          </Text>
        )}
        <View className="mt-3">
          <View className="overflow-hidden bg-surfaceRaised" style={{ height: BAR, borderRadius: BAR / 2 }}>
            {spent > 0 && budget ? <Fill share={isOver ? 1 : spent / total} color={color} /> : null}
          </View>
        </View>
        {budget ? (
          <View className="mt-3 flex-row justify-between gap-2">
            <Text className="font-sansMed text-sm text-textSecondary" style={TABULAR}>
              {wholeDollars(spent, isMasked)} spent
            </Text>
            {paceLabel ? (
              <Text className="font-sansSemi text-sm" style={[TABULAR, { color }]}>
                {paceLabel}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    </View>
  )
}

/** The bar's fill, running out to where spending has got to when it first shows. At least as wide as it is tall. */
function Fill({ share, color }: { share: number; color: string }) {
  const shown = useSharedValue(0)
  useEffect(() => {
    shown.value = withTiming(share, { duration: 500, easing: Easing.out(Easing.cubic) })
  }, [shown, share])
  const style = useAnimatedStyle(() => ({ width: `${shown.value * 100}%` }))
  return <Animated.View style={[{ minWidth: BAR, height: BAR, borderRadius: BAR / 2, backgroundColor: color }, style]} />
}
