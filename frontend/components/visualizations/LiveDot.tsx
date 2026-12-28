import { createContext, memo, useContext, useEffect, useState, type ReactNode } from 'react'
import { Animated, Easing, Platform, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useIsFocused } from 'expo-router'
import { hexToRgba } from '@/constants/theme'
import { useIsScrolledPast } from '@/hooks/useScrollPosition'
import type { ScrollPosition } from '@/lib/ui/scrollPosition'

/** One ripple's length; the ring grows and fades over this, then starts again. */
const RIPPLE_MS = 1800
/** The dot's radius; the ripple starts just outside it and grows to REACH. */
const RADIUS = 3.5
const RIPPLE_FROM = RADIUS + 0.5
const REACH = 16
/** How strong the ripple is as it leaves the dot. */
const STRENGTH = 0.45
/** The still halo, with Reduce Motion on. */
const HALO = RADIUS * 2.3

const LiveContext = createContext(true)

/** Stills the live dots inside while they can't be seen: their view isn't the one showing, or the page is scrolled past them. */
export function LiveScope({ isShown, position, until, children }: { isShown: boolean; position: ScrollPosition; until: number; children: ReactNode }) {
  const isPast = useIsScrolledPast(position, until)
  return <LiveContext.Provider value={isShown && !isPast}>{children}</LiveContext.Provider>
}

/**
 * The latest point on a chart, marked as live: a solid dot with a ring rippling out of it and fading, on a loop. With
 * Reduce Motion on it holds still as a plain halo.
 *
 * Views laid over the chart's Svg, not circles inside it: anything that moves in an Svg has iOS draw all of that Svg
 * again, so a ripple in there redrew the whole chart every frame for as long as the app was open. Out here the system
 * only scales a circle it has already drawn, with React Native's own driver, which leaves the JS thread and the view
 * tree alone.
 */
export const LiveDot = memo(function LiveDot({ x, y, color }: { x: number; y: number; color: string }) {
  const reduceMotion = useReducedMotion()
  const isLive = useContext(LiveContext)
  const isRunning = useIsFocused() && isLive && !reduceMotion
  const [progress] = useState(() => new Animated.Value(0))

  useEffect(() => {
    if (!isRunning) return
    progress.setValue(0)
    const ripple = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: RIPPLE_MS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
        // A loop that never ends would hold back anything waiting for the app to be idle.
        isInteraction: false,
      }),
    )
    ripple.start()
    return () => ripple.stop()
  }, [isRunning, progress])

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>
      {reduceMotion ? (
        <View style={circle(HALO, hexToRgba(color, 0.18))} />
      ) : (
        <Animated.View
          style={[
            circle(REACH, color),
            {
              opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [STRENGTH, 0] }),
              transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [RIPPLE_FROM / REACH, 1] }) }],
            },
          ]}
        />
      )}
      <View style={circle(RADIUS, color)} />
    </View>
  )
})

/** A circle centred on the point it's placed at. */
function circle(radius: number, color: string) {
  return {
    position: 'absolute',
    left: -radius,
    top: -radius,
    width: radius * 2,
    height: radius * 2,
    borderRadius: radius,
    backgroundColor: color,
  } as const
}
