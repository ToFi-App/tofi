import type { ReactNode } from 'react'
import { Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CountUp } from '@/components/ui/CountUp'
import { FitText } from '@/components/ui/FitText'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, newTabsType, shadow } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { formatMaskableAmount } from '@/lib/format/money'

/** Under a cent either way is level. */
const LEVEL = 0.005

const PAGE_SIDES = 20

interface MonthTotalProps {
  title: 'Expenses' | 'Income'
  total: number
  previousTotal: number
  /** Last month, short. */
  previousName: string
  /** What's left of the budgets, below zero once over. Null on Income, and before a budget is set. */
  budgetLeft: number | null
}

/** The month's total, with how it compares with last month and what's left of the budget in pills under it, over the page's hills. */
export function MonthTotal({ title, total, previousTotal, previousName, budgetLeft }: MonthTotalProps) {
  const { isMasked } = useAmountsMasked()
  const { width } = useWindowDimensions()
  const change = total - previousTotal
  const isLevel = Math.abs(change) < LEVEL
  // Up is bad for spending and good for income; level says so in neither colour.
  const changeColor = isLevel ? null : change > 0 === (title === 'Income') ? colors.income : colors.expense

  return (
    <View>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <CountUp value={total}>
        {(shown) => (
          <FitText
            text={formatMaskableAmount(shown, isMasked)}
            widest={formatMaskableAmount(total, isMasked)}
            type={newTabsType.hero}
            room={width - PAGE_SIDES * 2}
            className="text-textPrimary"
            style={TABULAR}
          />
        )}
      </CountUp>
      {previousTotal > 0 || budgetLeft != null ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {previousTotal > 0 ? (
            <Pill color={changeColor} icon={isLevel ? null : <Ionicons name={change > 0 ? 'caret-up' : 'caret-down'} size={11} color={changeColor ?? colors.textPrimary} />}>
              {isLevel ? `Same as ${previousName}` : `${formatMaskableAmount(Math.abs(change), isMasked)} vs ${previousName}`}
            </Pill>
          ) : null}
          {budgetLeft != null ? (
            <Pill color={budgetLeft < 0 ? colors.expense : null}>
              {`${formatMaskableAmount(Math.abs(budgetLeft), isMasked)} ${budgetLeft < 0 ? 'over budget' : 'budget left'}`}
            </Pill>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

/** Solid white and lifted, since a veil is lost on so pale a sky, its words in the colour of good news or bad, or in black for neither. */
function Pill({ color, icon, children }: { color: string | null; icon?: ReactNode; children: string }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full px-3 py-1.5" style={[shadow.sm, { backgroundColor: colors.surface }]}>
      {icon}
      <Text className="font-sansSemi text-sm" style={[TABULAR, { color: color ?? colors.textPrimary }]}>
        {children}
      </Text>
    </View>
  )
}
