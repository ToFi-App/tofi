import { useVerticalBarEdgeIOS } from 'expo-status-bar'
import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTabBarOverlap } from '@/components/navigation/FloatingTabs'
import { duoPanes } from '@/lib/layout/duoPanes'

/** Clear space under the header, and more of it where the header has moved into iPhone Duo's side bar. */
const TOP_GAP = 8
const RAIL_TOP_GAP = 24
const BOTTOM_GAP = 24

/**
 * How a tab lays itself out in the window it has: one pane or two, and the room to leave at its
 * edges. The bars' own height isn't in here — each pane's scroll view is inset for those by iOS
 * (contentInsetAdjustmentBehavior) — only the gap past them.
 */
export function useDuoLayout() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const tabBarOverlap = useTabBarOverlap()
  const hasRail = useVerticalBarEdgeIOS() !== null
  return {
    ...duoPanes(width, height),
    top: hasRail ? RAIL_TOP_GAP : TOP_GAP,
    bottom: BOTTOM_GAP + tabBarOverlap,
    left: insets.left,
    right: insets.right,
  }
}
