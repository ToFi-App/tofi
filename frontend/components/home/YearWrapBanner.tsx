import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, hexToRgba, shadow, yearWrapColors } from '@/constants/theme'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { wrapYear } from '@/lib/yearWrap/computeYearWrap'
import { haptics } from '@/lib/ui/haptics'
import { YearWrapStory } from '@/components/yearWrap/YearWrapStory'
import { YearWidget } from '@/components/widgets/YearWidget'

/** PostHog flag that turns the recap on (docs/feature-flags.md). */
export const YEAR_WRAP_FLAG = 'year-wrap'

/** Whether there's a recap to offer, for a page that lays itself out around it. */
export function useYearWrapShown(): boolean {
  return useFeatureFlag(YEAR_WRAP_FLAG)
}

/**
 * Home's way into the year-end recap: a bright card at the top of the sheet, there only while the
 * `year-wrap` flag is on, so the recap can be tried on a few accounts before everyone sees it, and
 * taken down again in the new year without an update.
 */
export function YearWrapBanner({ look = 'banner' }: { look?: 'banner' | 'widget' }) {
  const enabled = useYearWrapShown()
  const [open, setOpen] = useState(false)
  if (!enabled) return null
  const year = wrapYear(new Date())
  const c = yearWrapColors.banner

  return (
    <>
      <Pressable
        onPress={() => {
          haptics.tap()
          setOpen(true)
        }}
        accessibilityRole="button"
        accessibilityLabel={`Your ${year} in ToFi. Open your year in review`}
        style={look === 'widget' ? { flex: 1 } : ({ pressed }) => [{ borderRadius: borderRadius.lg, ...shadow.lift, opacity: pressed ? 0.9 : 1 }]}
      >
        {look === 'widget' ? (
          <YearWidget year={year} />
        ) : (
        <LinearGradient
          colors={c.stops as unknown as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: borderRadius.lg, paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}
        >
          <Text style={{ fontSize: 30 }}>✨</Text>
          <View style={{ flex: 1 }}>
            <Text className="font-display text-md" style={{ color: c.ink }}>{`Your ${year} in ToFi`}</Text>
            <Text className="font-sansMed text-sm" style={{ color: hexToRgba(c.ink, 0.85), marginTop: 2 }}>
              Your year in review is ready
            </Text>
          </View>
          <View className="items-center justify-center rounded-full" style={{ width: 32, height: 32, backgroundColor: hexToRgba(c.ink, 0.22) }}>
            <Ionicons name="play" size={14} color={c.ink} />
          </View>
        </LinearGradient>
        )}
      </Pressable>
      <YearWrapStory visible={open} onClose={() => setOpen(false)} />
    </>
  )
}
