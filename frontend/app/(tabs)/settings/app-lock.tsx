import { Stack } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, ScrollView, Switch, View } from 'react-native'
import { colors } from '@/constants/theme'
import { SettingsBody, SettingsCard, SettingsTitle, StatusPill } from '@/components/settings/SettingsBlocks'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { authenticate } from '@/lib/appLock/authenticate'
import { useAppLockEnabled } from '@/hooks/useAppLockEnabled'
import { useLockAvailability } from '@/hooks/useLockAvailability'

/** The app-lock setting, laid out like Notifications: one card, its switch, and what's true now. */
export default function AppLockSettingsScreen() {
  const [enabled, setEnabled] = useAppLockEnabled()
  const { isLoading, canLock, label } = useLockAvailability()
  const [isUpdating, setIsUpdating] = useState(false)

  // Either way takes a check first, so someone holding an unlocked phone can't switch the lock off,
  // and turning it on proves the lock will actually open for its owner.
  async function handleChange(next: boolean) {
    // With no passcode there is nothing to check against, so turning off goes straight through —
    // otherwise a lock set before the passcode was removed could never be switched off.
    if (!canLock && !next) {
      setEnabled(false)
      return
    }
    setIsUpdating(true)
    try {
      if (await authenticate(`${next ? 'Turn on' : 'Turn off'} ${label}`)) setEnabled(next)
    } finally {
      setIsUpdating(false)
    }
  }

  // The switch speaks for itself; a line is only needed when there is no passcode, to say why the
  // switch is missing or why the lock isn't asking.
  const notice = canLock
    ? null
    : enabled
      ? 'Paused: this iPhone has no passcode, so ToFi opens without asking. The lock comes back when you set a passcode in iOS Settings.'
      : 'Set a passcode in iOS Settings to lock ToFi.'

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="flex-1" contentContainerClassName="gap-4 px-5 py-4">
      <Stack.Screen options={{ title: label }} />
      {isLoading ? (
        <View className="items-center py-8">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <SettingsCard>
          <View className="flex-row items-center justify-between gap-3">
            <SettingsTitle>Lock with {label}</SettingsTitle>
            {/* No passcode means nothing to unlock with, so turning on could only fail. A lock left
                on from before keeps its switch, so it can still be turned off. */}
            {!canLock && !enabled ? (
              <StatusPill isOn={false} />
            ) : isUpdating ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Switch
                value={enabled}
                onValueChange={(next) => void handleChange(next)}
                trackColor={{ true: colors.primary }}
                accessibilityLabel={`Lock with ${label}`}
              />
            )}
          </View>
          {notice ? <SettingsBody>{notice}</SettingsBody> : null}
        </SettingsCard>
      )}
      <TabBarSpacer />
    </ScrollView>
  )
}
