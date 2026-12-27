import type { ReactNode } from 'react'
import { Stack } from 'expo-router'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { colors, pageBackdrop } from '@/constants/theme'

const HAS_LIQUID_GLASS = isLiquidGlassAvailable()

/**
 * One tab's stack, with the system's own header so iOS can place it: across the top on an ordinary
 * iPhone, in the side bar on iPhone Duo. The header is clear and unnamed, since each tab's page
 * carries its own heading; a page pushed over the tab names itself with PAGE_HEADER.
 *
 * Before iOS 26 a clear header has no glass behind its buttons, so scrolled content would run
 * through them; there it takes the system's blur.
 */
export function TabStack({ children }: { children?: ReactNode }) {
  return (
    <Stack
      screenOptions={{
        headerTransparent: true,
        // title, not headerTitle: headerTitle wins over the title a pushed page gives itself.
        title: '',
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontFamily: 'Inter_600SemiBold' },
        headerBlurEffect: HAS_LIQUID_GLASS ? undefined : 'systemThinMaterialLight',
        contentStyle: { backgroundColor: pageBackdrop.stops[0] },
      }}
    >
      {children}
    </Stack>
  )
}

/** A page pushed over a tab: a solid header on the page's colour, which its content starts below. */
export const PAGE_HEADER = {
  headerTransparent: false,
  headerBlurEffect: undefined,
  headerStyle: { backgroundColor: pageBackdrop.stops[0] },
} as const
