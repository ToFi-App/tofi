import { Text, View } from 'react-native'
import { BudgetRing } from '@/components/categories/BudgetRing'
import { colors } from '@/constants/theme'

const SIZE = 64
/** The ring counts down the last week. Before that it's full: how long the trial was isn't known, only when it ends. */
const FULL_DAYS = 7

/** The days left of a trial, in a ring that empties as they run out. Not read out: the title beside it says the same. */
export function TrialRing({ days }: { days: number }) {
  return (
    <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }} accessibilityElementsHidden>
      <BudgetRing fraction={days / FULL_DAYS} color={colors.primary} size={SIZE} stroke={6} />
      <Text className="font-display text-lg text-textPrimary" maxFontSizeMultiplier={1.2}>{days}</Text>
    </View>
  )
}
