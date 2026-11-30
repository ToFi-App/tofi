import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { hexToRgba, yearWrapColors } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useYearWrap, type YearWrap } from '@/hooks/useYearWrap'
import { haptics } from '@/lib/ui/haptics'
import { buildCards, type CardSpec } from './cards'
import { Confetti } from './Confetti'
import { CARD_PADDING } from './primitives'

/** How long a card stays before the story moves on by itself. */
const CARD_MS = 7000

/**
 * The year-end recap, full screen over everything, as a story: tap the right side for the next
 * card, the left for the previous one, hold anywhere to pause. Cards move on by themselves every
 * seven seconds, and the last one waits.
 *
 * A Modal of its own rather than a route: the feed lives inside the tabs, and a pushed screen there
 * keeps the tab bar. It only opens from Home, when no sheet is up, so it never stacks on the sheet
 * host's own Modal.
 */
export function YearWrapStory({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      {visible ? <Story onClose={onClose} /> : null}
    </Modal>
  )
}

function Story({ onClose }: { onClose: () => void }) {
  const wrap = useYearWrap()
  if (!wrap) return <View style={{ flex: 1, backgroundColor: yearWrapColors.intro.bg }} />
  return <YearWrapStoryView wrap={wrap} onClose={onClose} />
}

/** The story itself, given a worked-out recap. */
export function YearWrapStoryView({ wrap, onClose, startAt = 0 }: { wrap: YearWrap; onClose: () => void; startAt?: number }) {
  const { isMasked } = useAmountsMasked()
  const insets = useSafeAreaInsets()
  const [index, setIndex] = useState(startAt)
  const [run, setRun] = useState(0)
  const restart = useCallback(() => {
    setIndex(0)
    setRun((r) => r + 1)
  }, [])
  const cards = useMemo(() => buildCards(wrap, isMasked, restart), [wrap, isMasked, restart])
  const count = cards.length
  const card = cards[Math.min(index, count - 1)]

  const progress = useSharedValue(0)
  const paused = useRef(false)

  const next = useCallback(() => setIndex((i) => Math.min(count - 1, i + 1)), [count])
  const previous = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])

  const play = useCallback(
    (from: number) => {
      progress.value = from
      progress.value = withTiming(1, { duration: (1 - from) * CARD_MS, easing: Easing.linear }, (finished) => {
        if (finished) runOnJS(next)()
      })
    },
    [progress, next],
  )

  // Each new card: restart its bar, and buzz when its big number lands.
  useEffect(() => {
    if (!card) return
    paused.current = false
    play(0)
    const timer = card.hapticAt != null ? setTimeout(() => (card.confetti ? haptics.success() : haptics.lift()), card.hapticAt) : null
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [index, run, card, play])

  const pause = () => {
    paused.current = true
    cancelAnimation(progress)
  }
  const resume = () => {
    if (!paused.current) return
    paused.current = false
    play(progress.value)
  }

  if (!card) return <View style={{ flex: 1, backgroundColor: yearWrapColors.intro.bg }} />

  const isLast = index === count - 1

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={card.dark ? 'dark' : 'light'} />
      <Background background={card.background} />

      {/* Taps underneath the card's content, so text never swallows a tap meant to move on. */}
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
        <Pressable style={{ flex: 3 }} onPress={previous} onLongPress={pause} onPressOut={resume} delayLongPress={220} accessibilityLabel="Previous card" accessibilityRole="button" />
        <Pressable style={{ flex: 7 }} onPress={isLast ? undefined : next} onLongPress={pause} onPressOut={resume} delayLongPress={220} accessibilityLabel="Next card" accessibilityRole="button" />
      </View>

      <View
        key={`${card.key}-${run}`}
        pointerEvents={card.interactive ? 'box-none' : 'none'}
        style={{ flex: 1, paddingTop: insets.top + 62, paddingBottom: insets.bottom + 24, paddingHorizontal: CARD_PADDING }}
      >
        {card.content}
      </View>

      {card.confetti ? <Confetti key={`confetti-${run}`} /> : null}

      {/* Progress and close, on top of everything. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 14, right: 14 }}>
        <View pointerEvents="none" style={{ flexDirection: 'row', gap: 4 }}>
          {cards.map((c, i) => (
            <ProgressBar key={c.key} state={i < index ? 'done' : i > index ? 'todo' : 'now'} progress={progress} ink={card.ink} />
          ))}
        </View>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingHorizontal: 4 }}>
          <Text className="font-display" style={{ color: card.ink, fontSize: 13 }}>{`Your ${wrap.year} in Money`}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={card.ink} />
          </Pressable>
        </View>
      </View>
    </View>
  )
}

function Background({ background }: { background: CardSpec['background'] }) {
  if (typeof background === 'string') return <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]} />
  return <LinearGradient colors={background as unknown as [string, string, ...string[]]} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />
}

function ProgressBar({ state, progress, ink }: { state: 'done' | 'now' | 'todo'; progress: SharedValue<number>; ink: string }) {
  const fill = useAnimatedStyle(() => ({ width: `${(state === 'done' ? 1 : state === 'todo' ? 0 : progress.value) * 100}%` }))
  return (
    <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: hexToRgba(ink, 0.3), overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', backgroundColor: ink }, fill]} />
    </View>
  )
}
