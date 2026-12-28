import { useEffect, type ReactNode } from 'react'
import { Pressable, Text, View, type DimensionValue } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { statusColor } from '@/components/budgets/statusColor'
import { SectionTitle } from '@/components/home/sheet/SectionTitle'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { wholeDollars } from '@/lib/format/money'
import type { YearMonth } from '@/lib/transactions/filterByMonth'

const BAR = 28
/** Room over the bar for "Today". */
const TODAY = 24
/** How far today's line runs past the bar, up and down into the ruler. */
const OVERHANG = 6
const RULER = 30
/** The days the ruler names, before the last. */
const NAMED = [1, 8, 15, 22]

const percent = (share: number): DimensionValue => `${share * 100}%`

interface BudgetRulerProps {
  month: YearMonth
  budget: MonthBudget | null
  onPress: () => void
  /** Beside the title. */
  trailing: ReactNode
}

/**
 * The month's budgets, first on Home's sheet: what's left, over a bar of what's spent, lying along a ruler of the
 * month's days. An even pace would have the bar reach today's line, so short of it is under pace. Teal on track,
 * amber ahead of pace, rose over. The way in to setting a budget before there is one.
 */
export function BudgetRuler({ month, budget, onPress, trailing }: BudgetRulerProps) {
  const { isMasked } = useAmountsMasked()
  const spent = budget?.spent ?? 0
  const total = budget?.budget ?? 0
  const isOver = spent > total
  const elapsed = budget && budget.elapsed > 0 && budget.elapsed < 1 ? budget.elapsed : null
  const color = budget ? statusColor(budget.status) : colors.primary
  const pace = elapsed != null && !isOver ? total * elapsed - spent : null
  const paceLabel = pace == null ? null : `${wholeDollars(Math.abs(pace), isMasked)} ${pace < 0 ? 'over' : 'under'} pace`
  const figure = wholeDollars(Math.abs(total - spent), isMasked)
  const context = `${isOver ? 'over' : 'left of'} ${wholeDollars(total, isMasked)}`

  return (
    <View>
      <SectionTitle title="Budget" onPress={onPress} trailing={trailing} accessibilityLabel={budget ? 'Budget' : 'Set a monthly budget'} />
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
        <View style={{ marginTop: elapsed != null ? 8 + TODAY : 16 }}>
          <View className="overflow-hidden bg-surfaceRaised" style={{ height: BAR, borderRadius: BAR / 2 }}>
            {spent > 0 && budget ? <Fill share={isOver ? 1 : spent / total} color={color} /> : null}
          </View>
          <Ruler days={new Date(month.year, month.month, 0).getDate()} />
          {elapsed != null ? (
            <>
              <View
                className="absolute"
                style={{ left: percent(elapsed), marginLeft: -2.5, top: -OVERHANG, width: 5, height: BAR + OVERHANG + 18, borderRadius: 2.5, borderWidth: 1, borderColor: colors.surface, backgroundColor: colors.textPrimary }}
              />
              {/* A box centred on the line, kept inside the sheet on the month's first and last days. */}
              <View className="absolute items-center" style={{ left: percent(Math.min(0.94, Math.max(0.06, elapsed))), marginLeft: -30, width: 60, top: -TODAY - 2 }}>
                <Text className="font-sansSemi text-xs text-textPrimary">Today</Text>
              </View>
            </>
          ) : null}
        </View>
        {budget ? (
          <View className="mt-2 flex-row justify-between gap-2">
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

/** A mark for the end of each day, so today's lines up with an even pace. */
function Ruler({ days }: { days: number }) {
  const named = [...NAMED, days]
  return (
    <View style={{ height: RULER, marginTop: 8 }}>
      {Array.from({ length: days }, (_, i) => i + 1).map((day) => {
        const isNamed = named.includes(day)
        const isLast = day === days
        return (
          <View key={day} className="absolute top-0" style={{ left: percent(day / days), marginLeft: isLast ? -1.5 : -0.75 }}>
            <View style={{ width: 1.5, height: isNamed ? 9 : 5, backgroundColor: isNamed ? colors.textMuted : colors.borderStrong }} />
          </View>
        )
      })}
      {named.map((day) => (
        <Text
          key={day}
          className={`absolute font-sans text-xs text-textSecondary ${day === days ? 'text-right' : 'text-center'}`}
          style={{ top: 12, width: 30, left: percent(day / days), marginLeft: day === days ? -30 : -15 }}
        >
          {day}
        </Text>
      ))}
    </View>
  )
}
