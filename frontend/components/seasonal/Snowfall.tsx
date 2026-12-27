import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { Backdrop, spread } from '@/components/yearWrap/motion'
import { snowfall } from '@/constants/theme'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { isWinter } from '@/lib/seasonal/winter'
import { useSession } from '@/lib/supabase/auth'

/** PostHog flag that turns the snow on (docs/feature-flags.md). */
export const WINTER_UI_FLAG = 'winter-ui'

const FLAKE_COUNT = 18
/** Room above and below the screen, so a flake is fully out of sight when its fall starts over. */
const OFFSCREEN = 30
/** The longest step the clock takes in one frame, in ms, so snow resumes where it was after a pause. */
const MAX_STEP = 50

/**
 * Snow falling slowly over the app through the winter months, once signed in: the login page has none. It sits above the screens, whose
 * backgrounds are opaque, so it is few, small and faint enough to read figures through, and it never
 * takes a touch or a VoiceOver stop. With Reduce Motion on there is none (Backdrop).
 *
 * The flag turns it on, and only in season: left on, it still stops at the end of February.
 */
export function Snowfall() {
  const enabled = useFeatureFlag(WINTER_UI_FLAG)
  const { session } = useSession()
  if (!enabled || !session || !isWinter(new Date())) return null
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Backdrop>
        <Flakes />
      </Backdrop>
    </View>
  )
}

/**
 * One clock drives every flake. With a looping animation each, coming back from the background would
 * finish them all at once and restart them level with each other, falling in rows from then on.
 */
function Flakes() {
  const clock = useSharedValue(0)
  useFrameCallback(({ timeSincePreviousFrame }) => {
    clock.value += Math.min(timeSincePreviousFrame ?? 0, MAX_STEP)
  })
  return Array.from({ length: FLAKE_COUNT }, (_, i) => <Flake key={i} index={i} clock={clock} />)
}

function Flake({ index, clock }: { index: number; clock: SharedValue<number> }) {
  const { width, height } = useWindowDimensions()
  const size = 9 + ((index * 7) % 10)
  // Bigger flakes fall faster and show stronger, as nearer ones would.
  const nearness = (size - 9) / 9
  const duration = 19000 - nearness * 7000 + (index % 4) * 900
  const phase = spread(index, 23, 11)
  const x = spread(index, 37, 5) * width
  const sway = (index % 2 ? 1 : -1) * (10 + ((index * 7) % 14))
  const opacity = 0.35 + nearness * 0.25

  const style = useAnimatedStyle(() => {
    const t = (clock.value / duration + phase) % 1
    return {
      opacity: interpolate(t, [0, 0.08, 0.85, 1], [0, opacity, opacity, 0]),
      transform: [
        { translateX: Math.sin(t * Math.PI * 4) * sway },
        { translateY: -OFFSCREEN + t * (height + OFFSCREEN * 2) },
        { rotate: `${t * sway * 12}deg` },
      ],
    }
  })

  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: x - size / 2 }, style]}>
      <Ionicons name="snow" size={size} color={snowfall.flake} />
    </Animated.View>
  )
}
