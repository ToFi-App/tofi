import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { Pressable, Text, View, type StyleProp, type TextStyle } from 'react-native'
import { colors } from '@/constants/theme'
import { haptics } from '@/lib/ui/haptics'

interface ErrorBannerProps {
  message: string
  onDismiss?: () => void
  /** The screen couldn't load, rather than an action failing: dismissible, but never buzzes. */
  isLoadError?: boolean
  /** The message's type, on a screen with its own type scale. */
  messageStyle?: StyleProp<TextStyle>
}

// Inline error banner: rose background, dismiss button — not a modal (design.md).
export function ErrorBanner({ message, onDismiss, isLoadError = false, messageStyle }: ErrorBannerProps) {
  // A dismissible banner is normally an action that just failed (a save, a delete), so it lands with
  // an error buzz. One reporting a screen that couldn't load stays silent — a buzz every time that
  // screen opens would only nag.
  const isActionError = onDismiss != null && !isLoadError
  useEffect(() => {
    if (isActionError) haptics.error()
  }, [message, isActionError])

  return (
    <View className="flex-row items-start gap-3 rounded-md bg-expense/10 px-4 py-3">
      <Text className="flex-1 font-sans text-base text-expense" style={messageStyle}>{message}</Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} accessibilityLabel="Dismiss error" hitSlop={8} className="ml-auto">
          <Ionicons name="close" size={18} color={colors.expense} />
        </Pressable>
      ) : null}
    </View>
  )
}
