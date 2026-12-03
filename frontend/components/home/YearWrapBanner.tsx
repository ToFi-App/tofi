import { Pressable, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, hexToRgba, shadow, yearWrapColors } from '@/constants/theme'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { wrapYear } from '@/lib/yearWrap/computeYearWrap'
import { haptics } from '@/lib/ui/haptics'
import { YEAR_WRAP_FLAG } from '@/lib/yearWrap/flag'
import { requestYearWrapOpen, useYearWrapSeen } from '@/lib/yearWrap/announce'

/**
 * Home's way into the year-end recap: a bright card at the top of the sheet, there only while the
 * `year-wrap` flag is on, so the recap can be tried on a few accounts before everyone sees it, and
 * taken down again in the new year without an update. A red dot sits on it until the recap has
 * been opened, matching the badge on the app icon. The recap itself is shown by YearWrapHost.
 */
export function YearWrapBanner() {
  const enabled = useFeatureFlag(YEAR_WRAP_FLAG)
  const seen = useYearWrapSeen()
  if (!enabled) return null
  const year = wrapYear(new Date())
  const c = yearWrapColors.banner

  return (
    <Pressable
      onPress={() => {
        haptics.tap()
        requestYearWrapOpen()
      }}
      accessibilityRole="button"
      accessibilityLabel={`Your ${year} in ToFi. Open your year in review${seen ? '' : ', new'}`}
      style={({ pressed }) => [{ borderRadius: borderRadius.lg, ...shadow.lift, opacity: pressed ? 0.9 : 1 }]}
    >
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
      {seen ? null : (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: -4, right: -4, width: 16, height: 16, borderRadius: 8, backgroundColor: c.dot, borderWidth: 2, borderColor: c.ink }}
        />
      )}
    </Pressable>
  )
}
