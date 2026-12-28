import type { DimensionValue } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { usePageTopColor } from '@/components/widgets/PageTint'
import { hexToRgba } from '@/constants/theme'

/** How far below a pinned bar the content fades out, rather than being cut off at its edge. */
export const BAR_EDGE_FADE = 28

/**
 * The soft edge under a bar pinned over a scrolling page — Home's collapsed calendar, the Net Worth
 * tab's view tabs: a strip running from the page's colour to clear, laid just below the bar, so what
 * scrolls up softens out of sight before the bar instead of being sliced by it. The bar itself is
 * solid in the same colour, so the two read as one. Touches pass through it.
 */
export function BarEdgeFade({ top, visible = true }: { top: DimensionValue; visible?: boolean }) {
  const color = usePageTopColor()
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[color, hexToRgba(color, 0)]}
      style={{ position: 'absolute', top, left: 0, right: 0, height: BAR_EDGE_FADE, opacity: visible ? 1 : 0 }}
    />
  )
}
