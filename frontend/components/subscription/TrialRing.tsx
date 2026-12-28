import { Text, View } from 'react-native'
import { BudgetRing } from '@/components/categories/BudgetRing'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabsType } from '@/constants/theme'

const SIZE = 64
/** On the redesigned Settings, the size of the badge the plan's other cards have, so their titles line up. */
const BADGE_SIZE = 44
/** The ring counts down the last week. Before that it's full: how long the trial was isn't known, only when it ends. */
const FULL_DAYS = 7

/** The days left of a trial, in a ring that empties as they run out. Not read out: the title beside it says the same. */
export function TrialRing({ days }: { days: number }) {
  if (usePageTint() != null) {
    return (
      <View className="items-center justify-center" style={{ width: BADGE_SIZE, height: BADGE_SIZE }} accessibilityElementsHidden>
        <BudgetRing fraction={days / FULL_DAYS} color={colors.primary} size={BADGE_SIZE} stroke={5} />
        <Text style={[newTabsType.small, { color: colors.textPrimary }]} maxFontSizeMultiplier={1.2}>
          {days}
        </Text>
      </View>
    )
  }
  return (
    <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }} accessibilityElementsHidden>
      <BudgetRing fraction={days / FULL_DAYS} color={colors.primary} size={SIZE} stroke={6} />
      <Text className="font-display text-lg text-textPrimary" maxFontSizeMultiplier={1.2}>{days}</Text>
    </View>
  )
}
