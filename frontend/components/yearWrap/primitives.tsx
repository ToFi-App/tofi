import { useEffect, useState, type ReactNode } from 'react'
import { Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { MASKED_AMOUNT } from '@/lib/format/money'

/**
 * The pieces every recap card is built from. Cards mount fresh each time they're shown (the story
 * keys them), so each entrance and count-up replays when a card comes round again.
 *
 * Motion follows the phone's Reduce Motion setting: Reanimated's entrances and timings skip to
 * their end on their own, and the JS-driven count-up below lands on its number at once.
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

/**
 * Every card's frame: a label at the top, its content centred in the space between, and at most
 * one short note at the bottom. One layout for all of them is most of what makes the story feel
 * designed rather than assembled.
 */
export function CardFrame({ label, note, children, ink, center = false }: { label: string; note?: string; children: ReactNode; ink: string; center?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Kicker color={ink} style={center ? { textAlign: 'center' } : undefined}>{label}</Kicker>
      <View style={{ flex: 1, justifyContent: 'center' }}>{children}</View>
      {note ? <Fine color={ink} style={center ? { textAlign: 'center' } : undefined}>{note}</Fine> : null}
    </View>
  )
}

/** Fades and lifts its children in, `step` beats after the card appears. */
export function Rise({ step = 0, children, style }: { step?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(150 + step * 320).duration(550)} style={style}>
      {children}
    </Animated.View>
  )
}

export function Kicker({ children, color, style }: { children: ReactNode; color: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text className="font-display" style={[{ color, opacity: 0.7, fontSize: 12, letterSpacing: 1.7, textTransform: 'uppercase' }, style]}>
      {children}
    </Text>
  )
}

/**
 * A headline that arrives a word at a time. Lines are given explicitly with "\n" — React Native
 * can't balance a wrap the way CSS can, so each headline is written to break where it reads best —
 * and a line that's still too long for a narrow phone wraps on its own.
 */
export function Headline({ text, color, size = 34, center = false, style }: { text: string; color: string; size?: number; center?: boolean; style?: StyleProp<ViewStyle> }) {
  let word = 0
  return (
    <View style={style}>
      {text.split('\n').map((line, l) => (
        <View key={l} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start' }}>
          {line.split(' ').map((w, i, words) => (
            <Animated.View key={i} entering={FadeInDown.delay(120 + word++ * 70).duration(450)}>
              <Text className="font-display" style={{ color, fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.03, marginRight: i < words.length - 1 ? size * 0.24 : 0 }}>
                {w}
              </Text>
            </Animated.View>
          ))}
        </View>
      ))}
    </View>
  )
}

export function Body({ children, color, style }: { children: ReactNode; color: string; style?: StyleProp<TextStyle> }) {
  return <Text className="font-sans" style={[{ color, fontSize: 16, lineHeight: 23, opacity: 0.85 }, style]}>{children}</Text>
}

export function Strong({ children }: { children: ReactNode }) {
  return <Text className="font-sansSemi">{children}</Text>
}

export function Fine({ children, color, style }: { children: ReactNode; color: string; style?: StyleProp<TextStyle> }) {
  return <Text className="font-sans" style={[{ color, fontSize: 12, lineHeight: 17, opacity: 0.6 }, style]}>{children}</Text>
}

/** A thin rule in the card's ink, between a card's headline number and its details. */
export function Rule({ color, style }: { color: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ borderTopWidth: 1.5, borderColor: color, opacity: 0.18, marginVertical: 20 }, style]} />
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
  const reduceMotion = useReducedMotion()
  const [shown, setShown] = useState(reduceMotion ? value : 0)
  useEffect(() => {
    if (reduceMotion) {
      setShown(value)
      return
    }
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
  }, [value, delay, duration, reduceMotion])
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
