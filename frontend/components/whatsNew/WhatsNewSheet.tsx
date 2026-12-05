import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { AppModal } from '@/components/ui/AppModal'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import type { WhatsNewRelease } from '@/lib/whatsNew/releases'
import { currentPendingRelease, markReleaseSeen } from '@/lib/whatsNew/seen'

/** PostHog flag that turns the sheet on (docs/feature-flags.md). */
export const WHATS_NEW_FLAG = 'whats-new'

/** Long enough for Home to draw first, so the sheet rises over the app rather than the splash. */
const SHOW_DELAY_MS = 700

/**
 * The once-per-release What's New sheet, modelled on the one Apple's own apps show after an
 * update: a centred title and a few icon rows, with room around them. Content lives in
 * lib/whatsNew/releases.ts.
 *
 * A native page sheet, so it can also be swiped down. Closing it either way records the release
 * as seen. Mounted once in the tabs layout, so it only ever appears inside the signed-in app.
 *
 * Behind the `whats-new` flag. While it's off nothing shows and nothing is recorded, so turning it
 * on later still shows the latest release to everyone who hasn't closed it. New installs are
 * skipped either way (lib/whatsNew/seen.ts).
 */
export function WhatsNewSheet() {
  const enabled = useFeatureFlag(WHATS_NEW_FLAG)
  const [release, setRelease] = useState<WhatsNewRelease | null>(null)

  // Re-runs when the flag turns on, which can be a moment after launch once PostHog answers.
  useEffect(() => {
    if (!enabled) return
    const pending = currentPendingRelease()
    if (!pending) return
    const timer = setTimeout(() => setRelease(pending), SHOW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [enabled])

  const close = () => {
    if (release) markReleaseSeen(release.id)
    setRelease(null)
  }

  return (
    <AppModal
      visible={release != null}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}
    >
      <View className="flex-1 bg-surface px-8">
        <Pressable
          onPress={close}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="absolute right-4 top-4 h-8 w-8 items-center justify-center rounded-full bg-surfaceRaised"
        >
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </Pressable>

        <Text className="mb-10 mt-12 text-center font-display text-xl text-textPrimary">What's new</Text>

        {release?.items.map((item) => (
          <View key={item.title} className="mb-6 flex-row items-start gap-4">
            <View className="w-8 items-center">
              <Ionicons name={item.icon} size={28} color={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="mb-0.5 font-sansSemi text-base text-textPrimary">{item.title}</Text>
              <Text className="font-sans text-sm leading-5 text-textSecondary">{item.subtitle}</Text>
            </View>
          </View>
        ))}
      </View>
    </AppModal>
  )
}
