import { View } from 'react-native'
import { useFrost } from '@/components/widgets/PageTint'
import { borderRadius, newTabs } from '@/constants/theme'

/**
 * The soft shadow of a card on Calendar's redesigned page (useFrost); nothing anywhere else. Goes first inside the card.
 *
 * Its own layer, kept as a picture. A card that lets the page through can't use the everyday shadow, which would show
 * inside it, so its shadow is drawn with the card's shape cut out, and iOS works that cut out again for every card on
 * every frame of a scroll or a swipe. As a picture it's worked out once and then only moved.
 */
export function FrostShadow({ radius = borderRadius.xl }: { radius?: number }) {
  if (!useFrost()) return null
  const edge = -newTabs.frost.borderWidth
  return (
    <View
      pointerEvents="none"
      shouldRasterizeIOS
      style={{ position: 'absolute', top: edge, left: edge, right: edge, bottom: edge, borderRadius: radius, boxShadow: newTabs.frostShadow }}
    />
  )
}
