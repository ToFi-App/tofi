import { useEffect, useState, type ReactNode } from 'react'
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { MASKED_AMOUNT } from '@/lib/format/money'

/**
 * The pieces every recap card is built from. Cards mount fresh each time they're shown (the story
 * keys them), so each entrance and count-up replays when a card comes round again.
 */

const TABULAR = { fontVariant: ['tabular-nums' as const] }
export const CARD_PADDING = 26

/** Whole dollars: a year's totals read better as "$18,460" than "$18,460.00". */
export function dollars(amount: number, masked: boolean, sign = ''): string {
  if (masked) return MASKED_AMOUNT
  return `${sign}$${Math.round(Math.abs(amount)).toLocaleString('en-US')}`
}

export function percent(share: number, signed = false): string {
  const value = Math.round(share * 100)
  if (!signed) return `${value}%`
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}%`
}

export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function shortDate(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number)
  return `${MONTHS_SHORT[m - 1]} ${d}`
}

/** Fades and lifts its children in, `step` beats after the card appears. */
export function Rise({ step = 0, children, style }: { step?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(150 + step * 320).duration(550)} style={style}>
      {children}
    </Animated.View>
  )
}

export function Kicker({ children, color }: { children: ReactNode; color: string }) {
  return (
    <Text className="font-display" style={{ color, opacity: 0.75, fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase' }}>
      {children}
    </Text>
  )
}

export function Headline({ children, color, size = 34, style }: { children: ReactNode; color: string; size?: number; style?: StyleProp<TextStyle> }) {
  return (
    <Text className="font-display" style={[{ color, fontSize: size, lineHeight: size * 1.08, letterSpacing: -size * 0.03 }, style]}>
      {children}
    </Text>
  )
}

export function Body({ children, color, style }: { children: ReactNode; color: string; style?: StyleProp<TextStyle> }) {
  return <Text className="font-sans" style={[{ color, fontSize: 16, lineHeight: 23, opacity: 0.88 }, style]}>{children}</Text>
}

export function Strong({ children }: { children: ReactNode }) {
  return <Text className="font-sansSemi">{children}</Text>
}

export function Fine({ children, color, style }: { children: ReactNode; color: string; style?: StyleProp<TextStyle> }) {
  return <Text className="font-sans" style={[{ color, fontSize: 12, lineHeight: 17, opacity: 0.65 }, style]}>{children}</Text>
}

/**
 * A number that counts up from zero after `delay` ms, easing out so it lands softly. Masked
 * amounts skip the count and show the mask: there's no number to animate towards.
 */
export function CountUp({
  value,
  format,
  delay = 500,
  duration = 1300,
  color,
  size = 80,
  style,
}: {
  value: number
  format: (n: number) => string
  delay?: number
  duration?: number
  color: string
  size?: number
  style?: StyleProp<TextStyle>
}) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    let frame = 0
    let start = 0
    const timer = setTimeout(() => {
      const step = (now: number) => {
        if (!start) start = now
        const k = Math.min(1, (now - start) / duration)
        setShown(value * (1 - Math.pow(1 - k, 3)))
        if (k < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [value, delay, duration])
  return (
    <Text
      className="font-display"
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[TABULAR, { color, fontSize: size, lineHeight: size * 1.02, letterSpacing: -size * 0.04 }, style]}
    >
      {format(shown)}
    </Text>
  )
}

/** A horizontal bar that grows to `fraction` of its track. */
export function GrowBar({ fraction, color, track, height = 12, delay = 600 }: { fraction: number; color: string; track: string; height?: number; delay?: number }) {
  const width = useSharedValue(0)
  useEffect(() => {
    width.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, fraction)), { duration: 900, easing: Easing.out(Easing.cubic) }))
  }, [fraction, delay, width])
  const style = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }))
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: height / 2, backgroundColor: color }, style]} />
    </View>
  )
}

/** A vertical bar that grows up to `fraction` of its column's height. */
export function GrowColumn({ fraction, style, delay }: { fraction: number; style: StyleProp<ViewStyle>; delay: number }) {
  const height = useSharedValue(0)
  useEffect(() => {
    height.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, fraction)), { duration: 900, easing: Easing.out(Easing.cubic) }))
  }, [fraction, delay, height])
  const animated = useAnimatedStyle(() => ({ height: `${height.value * 100}%` }))
  return <Animated.View style={[{ width: '100%' }, style, animated]} />
}
