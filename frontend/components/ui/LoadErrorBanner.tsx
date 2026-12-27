import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { colors } from '@/constants/theme'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { isOffline } from '@/lib/api/offline'
import { formatRelativeTime } from '@/lib/format/date'

/**
 * Says why a screen's numbers aren't current, and draws nothing when they are. With no connection it
 * gives their age, in a plain style: saved data is meant to be used, it just might be days old.
 *
 * `message` is for any other failure; without one, only being offline is mentioned.
 */
export function LoadErrorBanner({ message }: { message?: string }) {
  const { error, dismissError, savedAt } = useTransactionFeed()
  const offline = error != null && isOffline(error)
  // Keeps the age true on a screen left open.
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!offline) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [offline, savedAt])

  if (error == null) return null
  // Under a minute old, the data is as good as current, so there's no age worth giving.
  const isAged = savedAt > 0 && now - savedAt >= 60_000
  if (!offline) return message ? <ErrorBanner message={message} onDismiss={dismissError} isLoadError /> : null
  return (
    <View className="flex-row items-center gap-3 rounded-md bg-surfaceRaised px-4 py-3">
      <Ionicons name="cloud-offline-outline" size={18} color={colors.textSecondary} />
      <Text className="flex-1 font-sans text-base text-textPrimary">
        {isAged ? `You're offline. Showing data from ${formatRelativeTime(savedAt, now)}.` : "You're offline."}
      </Text>
      <Pressable onPress={dismissError} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={8}>
        <Ionicons name="close" size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  )
}
