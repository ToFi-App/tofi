import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { BlurView } from 'expo-blur'
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
import { LinearGradient } from 'expo-linear-gradient'
import { borderRadius, glassPane, shadow } from '@/constants/theme'

// Both checks: some iOS 26 betas report the design but crash on the API.
const HAS_LIQUID_GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable()

interface GlassPaneProps {
  children: ReactNode
  /**
   * 'content' is a frosted pane that sits on the page. 'floating' hovers over content that scrolls
   * beneath it, and is Liquid Glass from iOS 26.
   */
  layer?: 'content' | 'floating'
  radius?: number
  style?: StyleProp<ViewStyle>
}

/**
 * A pane of glass over a colourful backdrop. Following Apple's guidelines, only the floating layer is
 * Liquid Glass, and nothing inside it should be: glass can't sample other glass, so controls on it
 * take plain translucent fills. Elsewhere it is a system material under a sheen with a bright rim.
 */
export function GlassPane({ children, layer = 'content', radius = borderRadius.xl, style }: GlassPaneProps) {
  const isFloating = layer === 'floating'
  if (isFloating && HAS_LIQUID_GLASS) {
    return (
      <View style={style}>
        {/* Behind the content rather than around it, so the content lays out the same on every iOS. */}
        <GlassView colorScheme="light" tintColor={glassPane.liquidTint} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
        {children}
      </View>
    )
  }
  // The shadow goes on an outer view that doesn't clip: a clipped view can't cast one.
  return (
    <View style={[{ borderRadius: radius }, shadow.lift, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <BlurView
          intensity={isFloating ? 100 : 60}
          tint="systemUltraThinMaterialLight"
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient colors={isFloating ? glassPane.floatingSheen : glassPane.sheen} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: glassPane.rim }]} />
      </View>
      {children}
    </View>
  )
}
