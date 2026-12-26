import { useEffect, type ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

/**
 * The recap's background life: things drifting, swaying and twinkling behind a card's content, so
 * no card sits still. Each is a few absolutely positioned glyphs on one looping clock apiece, laid
 * out from a fixed pattern rather than at random, so a card looks the same every time it's shown.
 *
 * It is all decoration, so with the phone's Reduce Motion setting on none of it is drawn, and the
 * badges that bob or hover stay still.
 */

/** A spread of 0–1 values that looks scattered but is the same on every render. */
export function spread(i: number, step: number, offset = 0): number {
  return ((i * step + offset) % 100) / 100
}

/** A clock from 0 to 1 that loops forever, starting `phase` of the way through. */
function useLoop(duration: number, phase = 0, delay = 0): SharedValue<number> {
  const t = useSharedValue(phase)
  const reduceMotion = useReducedMotion()
  useEffect(() => {
    if (reduceMotion) return
    const rest = withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration, easing: Easing.linear })), -1)
    t.value = withDelay(delay, withSequence(withTiming(1, { duration: (1 - phase) * duration, easing: Easing.linear }), rest))
  }, [duration, phase, delay, t, reduceMotion])
  return t
}

/** A value that swings 0 → 1 → 0 forever, easing at each end. */
function useSwing(duration: number, delay = 0): SharedValue<number> {
  const t = useSharedValue(0)
  const reduceMotion = useReducedMotion()
  useEffect(() => {
    if (reduceMotion) return
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true))
  }, [duration, delay, t, reduceMotion])
  return t
}

export function Backdrop({ children }: { children: ReactNode }) {
  if (useReducedMotion()) return null
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {children}
    </View>
  )
}

/** Emoji rising slowly from the bottom of the card to the top, fading in and out. */
export function RisingEmoji({ emoji, count, opacity }: { emoji: string[]; count: number; opacity: number }) {
  const { width, height } = useWindowDimensions()
  return (
    <Backdrop>
      {Array.from({ length: count }, (_, i) => (
        <Riser
          key={i}
          glyph={emoji[i % emoji.length]}
          x={spread(i, 37) * (width - 30)}
          size={20 + (i * 5) % 14}
          duration={9000 + ((i * 7) % 6) * 1000}
          phase={spread(i, 23, 11)}
          rotate={(i % 2 ? 1 : -1) * (20 + ((i * 9) % 40))}
          travel={height + 80}
          opacity={opacity}
        />
      ))}
    </Backdrop>
  )
}

function Riser({ glyph, x, size, duration, phase, rotate, travel, opacity }: { glyph: string; x: number; size: number; duration: number; phase: number; rotate: number; travel: number; opacity: number }) {
  const t = useLoop(duration, phase)
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.1, 0.85, 1], [0, opacity, opacity, 0]),
    transform: [{ translateY: -t.value * travel }, { rotate: `${t.value * rotate}deg` }],
  }))
  return (
    <Animated.Text allowFontScaling={false} style={[{ position: 'absolute', left: x, bottom: -40, fontSize: size }, style]}>
      {glyph}
    </Animated.Text>
  )
}

/** Small squares drifting up and across, like days going by: the heatmap card's backdrop. */
export function DriftingSquares({ colors, count, opacity }: { colors: readonly string[]; count: number; opacity: number }) {
  const { width, height } = useWindowDimensions()
  return (
    <Backdrop>
      {Array.from({ length: count }, (_, i) => (
        <Square
          key={i}
          color={colors[i % colors.length]}
          size={8 + ((i * 7) % 12)}
          x={spread(i, 41) * width * 1.2 - width * 0.2}
          y={height * (0.6 + spread(i, 53) * 0.6)}
          duration={11000 + ((i * 3) % 8) * 1000}
          phase={spread(i, 19, 7)}
          dx={width * 0.65}
          dy={-height * 0.75}
          opacity={opacity}
        />
      ))}
    </Backdrop>
  )
}

function Square({ color, size, x, y, duration, phase, dx, dy, opacity }: { color: string; size: number; x: number; y: number; duration: number; phase: number; dx: number; dy: number; opacity: number }) {
  const t = useLoop(duration, phase)
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.12, 0.88, 1], [0, opacity, opacity, 0]),
    transform: [{ translateX: t.value * dx }, { translateY: t.value * dy }, { rotate: `${t.value * 90}deg` }],
  }))
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: 3, backgroundColor: color }, style]} />
}

/** Large emoji swaying in place behind a card's content. */
export function SwayingEmoji({ items }: { items: { emoji: string; size: number; x: number; y: number; opacity: number }[] }) {
  return (
    <Backdrop>
      {items.map((item, i) => (
        <Swayer key={i} {...item} index={i} />
      ))}
    </Backdrop>
  )
}

function Swayer({ emoji, size, x, y, opacity, index }: { emoji: string; size: number; x: number; y: number; opacity: number; index: number }) {
  const t = useSwing(5000 + (index % 3) * 1000, index * 150)
  const dir = index % 2 ? 1 : -1
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dir * 11 * (t.value - 0.5) }, { translateY: -dir * 13 * (t.value - 0.5) }, { rotate: `${(t.value - 0.5) * 12}deg` }],
  }))
  return (
    <Animated.Text allowFontScaling={false} style={[{ position: 'absolute', left: x, top: y, fontSize: size, opacity }, style]}>
      {emoji}
    </Animated.Text>
  )
}

/** Four-point sparkles twinkling at their own pace across the card. */
export function Sparkles({ color, count, opacity }: { color: string; count: number; opacity: number }) {
  const { width, height } = useWindowDimensions()
  return (
    <Backdrop>
      {Array.from({ length: count }, (_, i) => (
        <Sparkle
          key={i}
          color={color}
          x={spread(i, 37, 5) * (width - 20)}
          y={spread(i, 61, 9) * (height - 40)}
          size={16 + ((i * 7) % 18)}
          duration={2200 + ((i * 7) % 24) * 100}
          delay={(i * 530) % 3000}
          opacity={opacity}
        />
      ))}
    </Backdrop>
  )
}

function Sparkle({ color, x, y, size, duration, delay, opacity }: { color: string; x: number; y: number; size: number; duration: number; delay: number; opacity: number }) {
  const t = useSwing(duration / 2, delay)
  const style = useAnimatedStyle(() => ({
    opacity: t.value * opacity,
    transform: [{ scale: 0.4 + t.value * 0.6 }, { rotate: `${t.value * 45}deg` }],
  }))
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[{ position: 'absolute', left: x, top: y, fontSize: size, color, textShadowColor: color, textShadowRadius: 8 }, style]}
    >
      ✦
    </Animated.Text>
  )
}

/** One ring of light pulsing out from the middle of the card, `delay` ms after it appears. */
export function Burst({ color, delay, top = '46%' }: { color: string; delay: number; top?: `${number}%` }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }))
  }, [delay, t])
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : 0.7 * (1 - t.value),
    transform: [{ scale: 0.05 + t.value * 1.2 }],
  }))
  return (
    <Backdrop>
      <Animated.View style={[{ position: 'absolute', left: '50%', top, width: 320, height: 320, marginLeft: -160, marginTop: -160, borderRadius: 160, borderWidth: 24, borderColor: color }, style]} />
    </Backdrop>
  )
}

/** Clouds crossing the top of the card, and a plane flying a dashed arc over them. */
export function Sky({ cloud = '☁️', plane = '✈️', pathColor }: { cloud?: string; plane?: string; pathColor: string }) {
  const { width } = useWindowDimensions()
  const clouds = [
    { top: 70, size: 46, duration: 16000, phase: 0.2 },
    { top: 150, size: 34, duration: 22000, phase: 0.55 },
    { top: 40, size: 28, duration: 19000, phase: 0.42 },
  ]
  return (
    <Backdrop>
      {clouds.map((c, i) => (
        <Cloud key={i} glyph={cloud} width={width} {...c} />
      ))}
      <FlightPath width={width} color={pathColor} />
      <Plane glyph={plane} width={width} />
    </Backdrop>
  )
}

function Cloud({ glyph, width, top, size, duration, phase }: { glyph: string; width: number; top: number; size: number; duration: number; phase: number }) {
  const t = useLoop(duration, phase)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: -140 + t.value * (width + 280) }] }))
  return (
    <Animated.Text allowFontScaling={false} style={[{ position: 'absolute', left: 0, top, fontSize: size, opacity: 0.55 }, style]}>
      {glyph}
    </Animated.Text>
  )
}

/** The arc the plane flies, in screen points: from off the left edge, over the top, down to the right. */
function arc(width: number) {
  return { p0: [-20, 202], p1: [width * 0.23, 102], p2: [width * 0.67, 102], p3: [width + 30, 162] } as const
}

function FlightPath({ width, color }: { width: number; color: string }) {
  // Dashes drawn as small dots along the arc, so no SVG is needed for a decorative line.
  const { p0, p1, p2, p3 } = arc(width)
  const dots = Array.from({ length: 34 }, (_, i) => {
    const s = i / 33
    const u = 1 - s
    return [
      u * u * u * p0[0] + 3 * u * u * s * p1[0] + 3 * u * s * s * p2[0] + s * s * s * p3[0],
      u * u * u * p0[1] + 3 * u * u * s * p1[1] + 3 * u * s * s * p2[1] + s * s * s * p3[1],
    ]
  })
  return (
    <>
      {dots.map(([x, y], i) => (
        <View key={i} style={{ position: 'absolute', left: x - 2, top: y - 1, width: 5, height: 2, borderRadius: 1, backgroundColor: color }} />
      ))}
    </>
  )
}

function Plane({ glyph, width }: { glyph: string; width: number }) {
  const t = useLoop(5500, 0, 600)
  const { p0, p1, p2, p3 } = arc(width)
  const style = useAnimatedStyle(() => {
    const s = t.value
    const u = 1 - s
    const x = u * u * u * p0[0] + 3 * u * u * s * p1[0] + 3 * u * s * s * p2[0] + s * s * s * p3[0]
    const y = u * u * u * p0[1] + 3 * u * u * s * p1[1] + 3 * u * s * s * p2[1] + s * s * s * p3[1]
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * s * (p2[0] - p1[0]) + 3 * s * s * (p3[0] - p2[0])
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * s * (p2[1] - p1[1]) + 3 * s * s * (p3[1] - p2[1])
    // ✈️ points up and to the right, so it lines up with the direction of travel 45° earlier.
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 45
    return {
      opacity: interpolate(s, [0, 0.08, 0.9, 1], [0, 1, 1, 0]),
      transform: [{ translateX: x - 13 }, { translateY: y - 15 }, { rotate: `${angle}deg` }],
    }
  })
  return (
    <Animated.Text allowFontScaling={false} style={[{ position: 'absolute', left: 0, top: 0, fontSize: 26 }, style]}>
      {glyph}
    </Animated.Text>
  )
}

/** Its child gently bobbing up and down, tilting a little: for an emoji badge that should feel alive. */
export function Bob({ children, delay = 0, distance = 4, style }: { children: ReactNode; delay?: number; distance?: number; style?: StyleProp<ViewStyle> }) {
  const t = useSwing(1200, delay)
  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: -distance * t.value }, { rotate: `${-4 * t.value}deg` }] }))
  return <Animated.View style={[style, animated]}>{children}</Animated.View>
}

/** Its child floating slowly up and down, for the personality emoji once it has popped in. */
export function Hover({ children, delay = 1000 }: { children: ReactNode; delay?: number }) {
  const t = useSwing(1500, delay)
  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * t.value }] }))
  return <Animated.View style={animated}>{children}</Animated.View>
}
