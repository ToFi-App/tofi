import { Text, View } from 'react-native'
import { BudgetRing } from '@/components/categories/BudgetRing'
import { GradientRing } from '@/components/widgets/GradientRing'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabsType } from '@/constants/theme'

const SIZE = 64
/** The ring counts down the last week. Before that it's full: how long the trial was isn't known, only when it ends. */
const FULL_DAYS = 7

/** The days left of a trial, in a ring that empties as they run out. Not read out: the title beside it says the same. */
export function TrialRing({ days }: { days: number }) {
  // On the redesigned Settings, the thick ring Home's budget has.
  if (usePageTint() != null) {
    return (
      <View accessibilityElementsHidden>
        <GradientRing id="trial-ring" fraction={days / FULL_DAYS} gradient="teal" size={84} stroke={12}>
          <Text style={[newTabsType.figure, { color: colors.textPrimary }]} maxFontSizeMultiplier={1.2}>
            {days}
          </Text>
        </GradientRing>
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
