import type { ReactNode } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AccountMarksFor } from '@/hooks/useAccountMarks'
import { PageTintContext } from '@/components/widgets/PageTint'
import { colors, fontFamily, newTabs, shadow, type PageTintName } from '@/constants/theme'
import { tourSample } from '@/lib/tour/sample'

/** The phone's share of the real screen's width. */
const PHONE_SHARE = 0.8
const BEZEL = 7
const CORNER = 44
export const STATUS_BAR = 54
/** Each redesigned page's colour once its backdrop has run out. */
const PAGE: Record<PageTintName, string> = {
  calendar: newTabs.ridge.ground,
  up: newTabs.chartPage.up.page,
  down: newTabs.chartPage.down.page,
  settings: newTabs.sheet,
}

/**
 * The app itself, a size down in a phone: its own components at their own size, on made-up data, then
 * scaled as one. Nothing in it can be tapped, so a swipe anywhere turns the tour's page. Runs off the
 * bottom of whatever holds it.
 */
export function TourPhone({ tint, children }: { /** The redesigned page it shows, or null for the current look. */ tint: PageTintName | null; children: ReactNode }) {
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
        { width: width * PHONE_SHARE, height, borderWidth: BEZEL, borderColor: colors.textPrimary, borderRadius: CORNER, backgroundColor: tint ? PAGE[tint] : colors.surface },
      ]}
    >
      <View style={{ width, height: height / scale, transform: [{ scale }], transformOrigin: 'top left' }}>
        <StatusBar />
        <PageTintContext.Provider value={tint}>
          <AccountMarksFor accounts={tourSample().accounts}>{children}</AccountMarksFor>
        </PageTintContext.Provider>
      </View>
    </View>
  )
}

/** Over the page's backdrop, which runs up behind it. */
function StatusBar() {
  return (
    <View className="flex-row items-center justify-between px-10" style={{ height: STATUS_BAR, zIndex: 1 }}>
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
