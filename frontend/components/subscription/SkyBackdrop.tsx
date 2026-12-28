import { Image, StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { skyBackdrop } from '@/constants/theme'

/**
 * The sky behind everything about the plan, so the three read as one: full screen on the paywall and the tour, and a wide
 * crop of the same photo on Settings' plan card, under a veil since small text sits right on its clouds.
 */
export function SkyBackdrop({ tone = 'page' }: { tone?: 'page' | 'card' }) {
  const isCard = tone === 'card'
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: skyBackdrop.base }]}>
      <Image
        source={isCard ? require('../../assets/paywall/clouds-card.jpg') : require('../../assets/paywall/clouds.jpg')}
        resizeMode="cover"
        accessible={false}
        accessibilityIgnoresInvertColors
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      />
      {isCard ? <LinearGradient colors={skyBackdrop.cardVeil} style={StyleSheet.absoluteFill} /> : null}
    </View>
  )
}
