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
  radius?: number
  /** Shows what's behind it as it is, rather than only its colours. For a drawn page, not a photo. */
  isClear?: boolean
  style?: StyleProp<ViewStyle>
}

/**
 * A pane of glass over a photo (the paywall) or a drawn page (Calendar's month): Liquid Glass from iOS 26, a system material under a white sheen before. Nothing on it
 * should be glass too: glass can't sample other glass, so controls on it take plain fills.
 */
export function GlassPane({ children, radius = borderRadius.xl, isClear = false, style }: GlassPaneProps) {
  const { sheen } = isClear ? glassPane.clear : glassPane
  // Clear glass is the same on every iOS: Liquid Glass can't be faded, which Calendar does as its month is swiped.
  if (HAS_LIQUID_GLASS && !isClear) {
    return (
      <View style={style}>
        {/* Behind the content rather than around it, so the content lays out the same on every iOS. */}
        <GlassView colorScheme="light" tintColor={glassPane.liquidTint} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
        {children}
      </View>
    )
  }
  // The shadow goes on an outer view that doesn't clip: a clipped view can't cast one. Clear glass takes a boxShadow,
  // which stays outside its edge; the other kind is cast by what's on the pane too, and would show through it.
  return (
    <View style={[{ borderRadius: radius }, isClear ? { boxShadow: glassPane.clear.boxShadow } : shadow.lift, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <BlurView intensity={isClear ? glassPane.clear.blur : 100} tint="systemUltraThinMaterialLight" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={sheen} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: glassPane.rim }]} />
      </View>
      {children}
    </View>
  )
}
