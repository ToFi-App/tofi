import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { AppModal } from '@/components/ui/AppModal'
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type EntryAnimationsValues,
  type ExitAnimationsValues,
  type SharedValue,
} from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, hexToRgba, yearWrapColors } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useYearWrap, type YearWrap } from '@/hooks/useYearWrap'
import { haptics } from '@/lib/ui/haptics'
import { buildCards, type CardSpec } from './cards'
import { Confetti } from './Confetti'
import { ToFiMark } from './ToFiMark'
import { CARD_PADDING } from './primitives'

/** How long a card stays before the story moves on by itself. */
const CARD_MS = 7000
const TURN = { duration: 550, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }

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
    <AppModal visible={visible} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      {visible ? <Story onClose={onClose} /> : null}
    </AppModal>
  )
}

function Story({ onClose }: { onClose: () => void }) {
  const wrap = useYearWrap()
  if (!wrap) return <Background background={yearWrapColors.intro.stops} />
  return <YearWrapStoryView wrap={wrap} onClose={onClose} />
}

/** The story itself, given a worked-out recap. */
export function YearWrapStoryView({ wrap, onClose, startAt = 0 }: { wrap: YearWrap; onClose: () => void; startAt?: number }) {
  const { isMasked } = useAmountsMasked()
  const insets = useSafeAreaInsets()
  const [index, setIndex] = useState(startAt)
  const [run, setRun] = useState(0)
  // Which way the last turn went: the next card pushes in from the right going forward, from the
  // left going back. A shared value, because the outgoing card's exit reads it when it plays, after
  // the render that removed it.
  const direction = useSharedValue(1)
  const hasTurned = useRef(false)

  const turn = useCallback(
    (to: number, dir: 1 | -1) => {
      hasTurned.current = true
      direction.value = dir
      setIndex(to)
    },
    [direction],
  )
  const restart = useCallback(() => {
    hasTurned.current = true
    direction.value = -1
    setIndex(0)
    setRun((r) => r + 1)
  }, [direction])

  const cards = useMemo(() => buildCards(wrap, isMasked, restart), [wrap, isMasked, restart])
  const count = cards.length
  const card = cards[Math.min(index, count - 1)]

  const progress = useSharedValue(0)
  const paused = useRef(false)

  const next = useCallback(() => setIndex((i) => {
    if (i >= count - 1) return i
    hasTurned.current = true
    direction.value = 1
    return i + 1
  }), [count, direction])
  const previous = useCallback(() => {
    if (index > 0) turn(index - 1, -1)
  }, [index, turn])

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

  if (!card) return <Background background={yearWrapColors.intro.stops} />

  const isLast = index === count - 1

  return (
    <View style={{ flex: 1, backgroundColor: colors.textPrimary }}>
      <StatusBar style={card.dark ? 'dark' : 'light'} />

      {/* Taps sit under the cards, which let them through everywhere but the share card's own
          buttons, so text never swallows a tap meant to move on. */}
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
        <Pressable style={{ flex: 3 }} onPress={previous} onLongPress={pause} onPressOut={resume} delayLongPress={220} accessibilityLabel="Previous card" accessibilityRole="button" />
        <Pressable style={{ flex: 7 }} onPress={isLast ? undefined : next} onLongPress={pause} onPressOut={resume} delayLongPress={220} accessibilityLabel="Next card" accessibilityRole="button" />
      </View>

      {/* The card: background and content as one layer, so a turn slides them together. The
          incoming card is mounted after the outgoing one and so lies on top of it. */}
      <Animated.View
        key={`${card.key}-${run}`}
        entering={hasTurned.current ? cardEnter(direction) : undefined}
        exiting={cardExit(direction)}
        pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, { shadowColor: colors.textPrimary, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } }]}
      >
        <Background background={card.background} />
        {card.backdrop}
        <View
          pointerEvents={card.interactive ? 'box-none' : 'none'}
          style={{ flex: 1, paddingTop: insets.top + 62, paddingBottom: insets.bottom + 24, paddingHorizontal: CARD_PADDING }}
        >
          {card.content}
        </View>
      </Animated.View>

      {card.confetti ? <Confetti key={`confetti-${run}`} /> : null}

      {/* Progress and close, on top of everything. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 14, right: 14 }}>
        <View pointerEvents="none" style={{ flexDirection: 'row', gap: 4 }}>
          {cards.map((c, i) => (
            <ProgressBar key={c.key} state={i < index ? 'done' : i > index ? 'todo' : 'now'} progress={progress} ink={card.ink} />
          ))}
        </View>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingHorizontal: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <ToFiMark size={15} />
            <Text className="font-display" style={{ color: card.ink, fontSize: 13 }}>{`Your ${wrap.year} in ToFi`}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={card.ink} />
          </Pressable>
        </View>
      </View>
    </View>
  )
}

/** The incoming card slides all the way in from the side the story is moving towards. */
function cardEnter(direction: SharedValue<number>) {
  return (values: EntryAnimationsValues) => {
    'worklet'
    return {
      initialValues: { transform: [{ translateX: direction.value * values.windowWidth }] },
      animations: { transform: [{ translateX: withTiming(0, TURN) }] },
    }
  }
}

/** The outgoing card drifts a third of the way off the other side and dims, as a page turns under. */
function cardExit(direction: SharedValue<number>) {
  return (values: ExitAnimationsValues) => {
    'worklet'
    return {
      initialValues: { transform: [{ translateX: 0 }], opacity: 1 },
      animations: {
        transform: [{ translateX: withTiming(-direction.value * values.windowWidth * 0.3, TURN) }],
        opacity: withTiming(0.55, TURN),
      },
    }
  }
}

function Background({ background }: { background: CardSpec['background'] }) {
  if (typeof background === 'string') return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: background }]} />
  return (
    <LinearGradient
      pointerEvents="none"
      colors={background as unknown as [string, string, ...string[]]}
      start={{ x: 0.3, y: 0 }}
      end={{ x: 0.7, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  )
}

function ProgressBar({ state, progress, ink }: { state: 'done' | 'now' | 'todo'; progress: SharedValue<number>; ink: string }) {
  const fill = useAnimatedStyle(() => ({ width: `${(state === 'done' ? 1 : state === 'todo' ? 0 : progress.value) * 100}%` }))
  return (
    <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: hexToRgba(ink, 0.3), overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', backgroundColor: ink }, fill]} />
    </View>
  )
}
