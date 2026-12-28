import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { statusColor } from '@/components/budgets/statusColor'
import type { MonthBudget } from '@/components/home/BudgetLine'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { formatMaskableAmount } from '@/lib/format/money'

/** How tall each fact's picture is: one bar, or two with a gap. */
const PICTURE = 22
const GAP = 4
/** Under a cent either way is level. */
const LEVEL = 0.005

interface MonthTotalProps {
  title: 'Expenses' | 'Income'
  total: number
  previousTotal: number
  previousName: string
  /** Null on Income, and before a budget is set. */
  budget: Pick<MonthBudget, 'budget' | 'spent' | 'status'> | null
}

/**
 * The month's total, over what puts it in proportion: how it compares with last month, as two bars, and for expenses
 * what's left of the budget, as one. Each says its amount first, then what it's an amount of.
 */
export function MonthTotal({ title, total, previousTotal, previousName, budget }: MonthTotalProps) {
  const { isMasked } = useAmountsMasked()
  const change = total - previousTotal
  const isLevel = Math.abs(change) < LEVEL
  const highest = Math.max(total, previousTotal, 1)
  // Up is bad for spending and good for income.
  const isGood = title === 'Income' ? change >= 0 : change <= 0
  const color = isLevel ? colors.primary : !isGood ? colors.warning : title === 'Income' ? colors.income : colors.primary
  const left = budget ? budget.budget - budget.spent : 0

  return (
    <Widget>
      <View className="justify-center" style={{ minHeight: 32 }}>
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <Text style={[newTabsType.balance, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
        {formatMaskableAmount(total, isMasked)}
      </Text>
      {previousTotal > 0 || budget ? (
        <View className="mt-4 flex-row gap-5">
          {previousTotal > 0 ? (
            <Fact
              figure={isLevel ? 'The same' : formatMaskableAmount(Math.abs(change), isMasked)}
              words={isLevel ? `as ${previousName}` : `${change < 0 ? 'less' : 'more'} than ${previousName}`}
            >
              <View style={{ gap: GAP }}>
                <Bar share={total / highest} color={color} height={(PICTURE - GAP) / 2} />
                <Bar share={previousTotal / highest} color={colors.borderStrong} height={(PICTURE - GAP) / 2} />
              </View>
            </Fact>
          ) : null}
          {budget ? (
            <Fact
              figure={formatMaskableAmount(Math.abs(left), isMasked)}
              words={left < 0 ? 'over budget' : 'left in budget'}
              color={left < 0 ? colors.expense : undefined}
            >
              <View style={{ borderRadius: PICTURE / 2, backgroundColor: colors.surfaceRaised }}>
                <Bar share={budget.budget > 0 ? Math.min(1, budget.spent / budget.budget) : 1} color={statusColor(budget.status)} height={PICTURE} />
              </View>
            </Fact>
          ) : null}
        </View>
      ) : null}
    </Widget>
  )
}

function Fact({ figure, words, color = colors.textPrimary, children }: { figure: string; words: string; color?: string; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={`${figure} ${words}`} className="flex-1">
      {children}
      <Text className="mt-2.5" style={[newTabsType.small, TABULAR, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {figure}
      </Text>
      <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={1}>
        {words}
      </Text>
    </View>
  )
}

function Bar({ share, color, height }: { share: number; color: string; height: number }) {
  return share > 0 ? <View style={{ width: `${share * 100}%`, minWidth: height, height, borderRadius: height / 2, backgroundColor: color }} /> : <View style={{ height }} />
}
