import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { ColorPools } from '@/components/ui/ColorPools'
import { auroraBackdrop } from '@/constants/theme'

/**
 * The paywall's backdrop: ToFi's mint, sky, lemon and lilac at full strength, fading to white behind the
 * prices. On a card it's only the mint and sky along the top, so the card's foot stays white.
 */
export function AuroraBackdrop({ size = 'page' }: { size?: 'page' | 'card' }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { stops, pools, strength, cardStops, cardStrength, cardFade } = auroraBackdrop
  const isCard = size === 'card'
  const fade = height * cardFade

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <LinearGradient colors={isCard ? cardStops : stops} end={{ x: 0.5, y: isCard ? cardFade : 1 }} style={StyleSheet.absoluteFill} />
      <ColorPools
        strength={isCard ? cardStrength : strength}
        width={width}
        height={height}
        pools={
          isCard
            ? [
                { id: 'aurora-card-mint', color: pools.mint, cx: width, cy: 0, r: fade },
                { id: 'aurora-card-sky', color: pools.sky, cx: 0, cy: 0, r: fade },
              ]
            : [
                { id: 'aurora-mint', color: pools.mint, cx: width * 0.95, cy: 0, r: width * 1.05 },
                { id: 'aurora-sky', color: pools.sky, cx: 0, cy: height * 0.16, r: width * 1.05 },
                { id: 'aurora-lemon', color: pools.lemon, cx: width * 1.05, cy: height * 0.48, r: width * 0.75 },
                { id: 'aurora-lilac', color: pools.lilac, cx: 0, cy: height * 0.64, r: width * 0.95 },
              ]
        }
      />
    </View>
  )
}
