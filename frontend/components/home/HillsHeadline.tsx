import { Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { signedAmount } from '@/components/home/MonthHeadline'
import { CountUp } from '@/components/ui/CountUp'
import { FitText } from '@/components/ui/FitText'
import { MaskToggle } from '@/components/ui/MaskToggle'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { MASKED_AMOUNT, formatMaskableAmount } from '@/lib/format/money'

/** The page's sides, then the eye and the gap before it. */
const AROUND = 20 * 2 + 28

/** The month's net over the hills, with what came in and went out under it. */
export function HillsHeadline({ totalIncome, totalExpense }: { totalIncome: number; totalExpense: number }) {
  const { isMasked } = useAmountsMasked()
  const { width } = useWindowDimensions()
  const net = totalIncome - totalExpense
  return (
    <View className="items-center">
      <Text className="font-sansSemi text-sm text-textPrimary">Net this month</Text>
      <MaskToggle color={colors.textPrimary}>
        <CountUp value={net}>
          {(shown) => (
            <FitText
              text={isMasked ? MASKED_AMOUNT : signedAmount(shown)}
              widest={isMasked ? MASKED_AMOUNT : signedAmount(net)}
              type={newTabsType.hero}
              room={width - AROUND}
              className="shrink text-textPrimary"
              style={TABULAR}
            />
          )}
        </CountUp>
      </MaskToggle>
      <View className="mt-1 flex-row gap-5">
        {(
          [
            ['arrow-down', colors.income, totalIncome, 'in'],
            ['arrow-up', colors.expense, totalExpense, 'out'],
          ] as const
        ).map(([icon, color, amount, word]) => (
          <View key={word} className="flex-row items-center gap-1">
            <Ionicons name={icon} size={15} color={color} />
            <CountUp value={amount}>
              {(shown) => (
                <Text className="font-sansMed text-base text-textPrimary" style={TABULAR}>
                  {formatMaskableAmount(shown, isMasked)} {word}
                </Text>
              )}
            </CountUp>
          </View>
        ))}
      </View>
    </View>
  )
}
