import type { ReactNode } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AccountMarksFor } from '@/hooks/useAccountMarks'
import { colors, fontFamily, shadow } from '@/constants/theme'
import { tourSample } from '@/lib/tour/sample'

/** The phone's share of the real screen's width. */
const PHONE_SHARE = 0.8
const BEZEL = 7
const CORNER = 44
const STATUS_BAR = 54

/**
 * The app itself, a size down in a phone: its own components at their own size, on made-up data, then
 * scaled as one. Nothing in it can be tapped, so a swipe anywhere turns the tour's page. Runs off the
 * bottom of whatever holds it.
 */
export function TourPhone({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions()
  const inside = width * PHONE_SHARE - BEZEL * 2
  const scale = inside / width

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="self-center overflow-hidden"
      style={[
        shadow.lift,
        { width: width * PHONE_SHARE, height, borderWidth: BEZEL, borderColor: colors.textPrimary, borderRadius: CORNER, backgroundColor: colors.surface },
      ]}
    >
      <View style={{ width, height: height / scale, transform: [{ scale }], transformOrigin: 'top left' }}>
        <StatusBar />
        <AccountMarksFor accounts={tourSample().accounts}>{children}</AccountMarksFor>
      </View>
    </View>
  )
}

function StatusBar() {
  return (
    <View className="flex-row items-center justify-between px-10" style={{ height: STATUS_BAR }}>
      <Text style={styles.time}>9:41</Text>
      <View style={styles.island} />
      <View className="flex-row items-center gap-1.5">
        <Ionicons name="cellular" size={16} color={colors.textPrimary} />
        <Ionicons name="wifi" size={16} color={colors.textPrimary} />
        <Ionicons name="battery-full" size={20} color={colors.textPrimary} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  time: { fontFamily: fontFamily.sansSemi, fontSize: 16, color: colors.textPrimary },
  island: { width: 112, height: 32, borderRadius: 16, backgroundColor: colors.textPrimary },
})
