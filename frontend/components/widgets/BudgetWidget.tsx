import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { statusColor } from '@/components/budgets/statusColor'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType, type NewTabsGradient } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import type { BudgetStatus } from '@/lib/budgets/budgetMath'
import { arcPath, pointOnCircle } from '@/lib/charts/arc'
import { wholeDollars } from '@/lib/format/money'

const SIZE = 104
const STROKE = 14
const RADIUS = (SIZE - STROKE) / 2
const CENTRE = SIZE / 2

/** Teal on track, amber ahead of pace, rose over: the same reading as everywhere else in the app. */
function gradientFor(status: BudgetStatus): NewTabsGradient {
  const color = statusColor(status)
  return color === colors.expense ? 'rose' : color === colors.warning ? 'amber' : 'teal'
}

/** How much of the month's budgets is spent, as a ring, and what's left. The way in to setting one before there is any. */
export function BudgetWidget({ budget, onPress }: { budget: MonthBudget | null; onPress: () => void }) {
  const { isMasked } = useAmountsMasked()
  const color = budget ? statusColor(budget.status) : colors.primary
  const [light, deep] = newTabs.gradients[budget ? gradientFor(budget.status) : 'teal']
  const used = budget && budget.budget > 0 ? budget.spent / budget.budget : 0
  const end = -90 + 360 * Math.min(1, used)
  const tip = pointOnCircle(CENTRE, CENTRE, RADIUS, end)
  const left = budget ? budget.budget - budget.spent : 0
  const caption = budget ? `${wholeDollars(Math.abs(left), isMasked)} ${left < 0 ? 'over' : 'left'}` : 'Set a budget'

  return (
    <Widget grow icon="wallet" title="Budget" color={color} onPress={onPress} accessibilityLabel={budget ? `Budget. ${Math.round(used * 100)}% used, ${caption}` : 'Set a monthly budget'}>
      <View className="mt-3 items-center gap-2">
        <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }}>
          <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
            <Defs>
              <LinearGradient id="budget-ring" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={light} />
                <Stop offset="1" stopColor={deep} />
              </LinearGradient>
            </Defs>
            <Circle cx={CENTRE} cy={CENTRE} r={RADIUS} fill="none" stroke={hexToRgba(light, 0.25)} strokeWidth={STROKE} />
            {used > 0.005 ? (
              <>
                <Path d={arcPath(CENTRE, CENTRE, RADIUS, -90, end)} fill="none" stroke="url(#budget-ring)" strokeWidth={STROKE} strokeLinecap="round" />
                {used < 1 ? <Circle cx={tip.x} cy={tip.y} r={3.5} fill={colors.surface} /> : null}
              </>
            ) : null}
          </Svg>
          {budget ? (
            <Text style={[newTabsType.small, TABULAR, { color: colors.textPrimary }]}>{Math.round(used * 100)}%</Text>
          ) : (
            <Ionicons name="add" size={28} color={colors.primary} />
          )}
        </View>
        <Text className="font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1}>
          {caption}
        </Text>
      </View>
    </Widget>
  )
}
