import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { BlurView } from 'expo-blur'
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
import { LinearGradient } from 'expo-linear-gradient'
import { OnGlassContext } from '@/components/ui/OnGlass'
import { borderRadius, glassPane, shadow } from '@/constants/theme'

// Both checks: some iOS 26 betas report the design but crash on the API.
const HAS_LIQUID_GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable()

interface GlassPaneProps {
  children: ReactNode
  radius?: number
  /** How much comes through: `frosted` over a photo, `clear` over a pale drawn page, `thin` where the drawing should keep its shape. */
  look?: 'frosted' | 'clear' | 'thin'
  style?: StyleProp<ViewStyle>
}

/**
 * A pane of glass over a photo or a drawn page (the paywall, Calendar's month, Net Worth's cards): Liquid Glass from
 * iOS 26, a system material under a white sheen before. Nothing on it should be glass too: glass can't sample other
 * glass, so controls on it take plain fills.
 */
export function GlassPane({ children: contents, radius = borderRadius.xl, look = 'frosted', style }: GlassPaneProps) {
  const children = <OnGlassContext.Provider value>{contents}</OnGlassContext.Provider>
  const { sheen, liquidTint, blur } = glassPane[look]
  if (HAS_LIQUID_GLASS) {
    return (
      <View style={style}>
        {/* Behind the content rather than around it, so the content lays out the same on every iOS. */}
        <GlassView colorScheme="light" tintColor={liquidTint} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
        {children}
      </View>
    )
  }
  // The shadow goes on an outer view that doesn't clip: a clipped view can't cast one.
  return (
    <View style={[{ borderRadius: radius }, shadow.lift, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <BlurView intensity={blur} tint="systemUltraThinMaterialLight" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={sheen} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: glassPane.rim }]} />
      </View>
      {children}
    </View>
  )
}
