import type { ComponentProps } from 'react'
import { LinearGradient } from 'expo-linear-gradient'
import { Ionicons } from '@expo/vector-icons'
import { colors, newTabs, type NewTabsGradient } from '@/constants/theme'

/** A white glyph on a bright rounded square, as in iOS Settings. */
export function IconTile({ icon, gradient, size = 32 }: { icon: ComponentProps<typeof Ionicons>['name']; gradient: NewTabsGradient; size?: number }) {
  return (
    <LinearGradient
      colors={newTabs.gradients[gradient]}
      style={{ width: size, height: size, borderRadius: size * 0.28, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={icon} size={Math.round(size * 0.56)} color={colors.textInverse} />
    </LinearGradient>
  )
}
