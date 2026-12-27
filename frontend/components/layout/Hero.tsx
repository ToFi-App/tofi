import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { heroGradient } from '@/constants/theme'
import { HeroBackground } from '@/components/home/HeroBackground'
import { usePane } from '@/components/layout/MasterDetail'
import { PageBackdrop } from '@/components/ui/PageBackdrop'

/** How far the sheet rides up over the bottom of the hero. */
const SHEET_OVERLAP = 24
const SHEET_CORNERS = { borderTopLeftRadius: 28, borderTopRightRadius: 28 }
/** Cast upward, onto the hero: the sheet reads as lying over it rather than beside it. */
const SHEET_SHADOW = { shadowColor: '#000', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.1, shadowRadius: 18, elevation: 6 }

/**
 * A list pane's mint top section, holding the tab's one figure. The colour runs edge to edge, under
 * the side bar on iPhone Duo and up behind the header; only what's in it is inset.
 */
export function Hero({ children }: { children: ReactNode }) {
  const pane = usePane()
  return (
    <View>
      {/* Its top colour above it too: behind the header, and when pulled down to refresh. */}
      <View style={{ position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: heroGradient.stops[0] }} />
      <HeroBackground />
      <View style={{ paddingTop: pane.top, paddingBottom: SHEET_OVERLAP + 28, paddingLeft: pane.left, paddingRight: pane.right, gap: 20 }}>
        {children}
      </View>
    </View>
  )
}

/** The page under the hero, riding up over it. */
export function Sheet({ children, gap = 24 }: { children: ReactNode; gap?: number }) {
  const pane = usePane()
  return (
    <View
      style={[
        { marginTop: -SHEET_OVERLAP, paddingTop: 20, paddingBottom: pane.bottom, paddingLeft: pane.left, paddingRight: pane.right, gap },
        SHEET_SHADOW,
        SHEET_CORNERS,
      ]}
    >
      {/* The corners are the backdrop's: clipping the sheet itself would clip its shadow. */}
      <PageBackdrop variant="sheet" rim cornerStyle={SHEET_CORNERS} />
      {children}
    </View>
  )
}

/** A list pane's own heading, for the tabs without a hero: the native header above it is unnamed. */
export function PageTitle({ title, accessory }: { title: string; accessory?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="font-display text-2xl text-textPrimary" accessibilityRole="header">
        {title}
      </Text>
      {accessory}
    </View>
  )
}
