import { Image, StyleSheet, View } from 'react-native'
import { skyBackdrop } from '@/constants/theme'

/** The sky behind the paywall and the tour. Full screens only: on a card it's a busy strip with text over it. */
export function SkyBackdrop() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: skyBackdrop.base }]}>
      <Image
        source={require('../../assets/paywall/clouds.jpg')}
        resizeMode="cover"
        accessible={false}
        accessibilityIgnoresInvertColors
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      />
    </View>
  )
}
