import { useEffect, useMemo } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated'
import { yearWrapColors } from '@/constants/theme'

const PIECES = 70
const DURATION = 2600

interface Piece {
  vx: number
  vy: number
  spin: number
  w: number
  h: number
  color: string
}

/**
 * One burst of confetti from just above the middle of the screen, for the personality reveal. A
 * single shared clock drives every piece, each with its own launch velocity, falling under a little
 * gravity and fading as it goes, so the burst costs one animation, not seventy.
 */
export function Confetti({ delay = 600 }: { delay?: number }) {
  const { width, height } = useWindowDimensions()
  const t = useSharedValue(0)
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECES }, () => ({
        vx: (Math.random() - 0.5) * width * 1.4,
        vy: -(height * 0.45 + Math.random() * height * 0.5),
        spin: (Math.random() - 0.5) * 1440,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        color: yearWrapColors.confetti[Math.floor(Math.random() * yearWrapColors.confetti.length)],
      })),
    [width, height],
  )

  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: DURATION, easing: Easing.linear }))
  }, [delay, t])

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => (
        <ConfettiPiece key={i} piece={piece} t={t} originX={width / 2} originY={height * 0.34} gravity={height * 2.2} />
      ))}
    </View>
  )
}

function ConfettiPiece({ piece, t, originX, originY, gravity }: { piece: Piece; t: SharedValue<number>; originX: number; originY: number; gravity: number }) {
  const style = useAnimatedStyle(() => {
    const s = t.value * (DURATION / 1000)
    return {
      opacity: t.value === 0 ? 0 : 1 - t.value,
      transform: [
        { translateX: originX + piece.vx * s * 0.6 },
        { translateY: originY + piece.vy * s + 0.5 * gravity * s * s * 0.35 },
        { rotate: `${piece.spin * t.value}deg` },
      ],
    }
  })
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: piece.w, height: piece.h, borderRadius: 1, backgroundColor: piece.color }, style]} />
}
