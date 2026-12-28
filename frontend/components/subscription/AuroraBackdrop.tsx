import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { ColorPools } from '@/components/ui/ColorPools'
import { auroraBackdrop } from '@/constants/theme'

/**
 * ToFi's mint, sky, lemon and lilac at full strength, fading to white at the foot: the tour's backdrop.
 * The paywall's ('glass') keeps its colour to the foot, for its glass to pick up. Settings' plan card wears it a few shades deeper; there the pools shrink with the card's height, or each would
 * cover the whole card and the colours would run together.
 */
export function AuroraBackdrop({ tone = 'page' }: { tone?: 'page' | 'card' | 'glass' }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  const { strength } = auroraBackdrop
  const { stops, pools } = tone === 'page' ? auroraBackdrop : auroraBackdrop[tone]
  const reach = Math.min(width, height * 0.8)

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <LinearGradient colors={stops} style={StyleSheet.absoluteFill} />
      <ColorPools
        strength={strength}
        width={width}
        height={height}
        pools={[
          { id: 'aurora-mint', color: pools.mint, cx: width * 0.95, cy: 0, r: reach * 1.05 },
          { id: 'aurora-sky', color: pools.sky, cx: 0, cy: height * 0.16, r: reach * 1.05 },
          { id: 'aurora-lemon', color: pools.lemon, cx: width * 1.05, cy: height * 0.48, r: reach * 0.75 },
          { id: 'aurora-lilac', color: pools.lilac, cx: 0, cy: height * 0.64, r: reach * 0.95 },
          ...(tone === 'glass' ? [{ id: 'aurora-mint-foot', color: pools.mint, cx: width * 0.9, cy: height, r: reach * 0.9 }] : []),
        ]}
      />
    </View>
  )
}
