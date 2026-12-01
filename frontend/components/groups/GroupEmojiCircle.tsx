import { useRef } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { lastEmoji } from '@/lib/groups/emoji'
import { haptics } from '@/lib/ui/haptics'

/** PostHog flag that turns on group emoji and the New group layout built around them (docs/feature-flags.md). */
export const GROUP_EMOJI_FLAG = 'group-emoji'

const SIZE = 88
const BADGE = 30

/**
 * A group's look in one place, like a contact photo: a circle filled with the group's colour,
 * holding its emoji, with a pencil badge to say it can be changed. Tapping it raises the phone's
 * keyboard on an off-screen field, and the first emoji typed fills the circle and closes the
 * keyboard; anything that isn't an emoji is ignored, so a stray letter does nothing.
 *
 * Neither iOS nor Android lets an app open the keyboard straight onto its emoji page, so it opens
 * wherever the person left it.
 */
export function GroupEmojiCircle({ value, color, onChange, disabled = false }: { value: string | null; color: string; onChange: (icon: string | null) => void; disabled?: boolean }) {
  const input = useRef<TextInput>(null)

  return (
    <View className="items-center gap-2">
      <Pressable
        onPress={() => input.current?.focus()}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={value ? `Group emoji ${value}. Change it` : 'Add an emoji'}
        style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
      >
        <View className="items-center justify-center rounded-full" style={{ width: SIZE, height: SIZE, backgroundColor: color }}>
          {value ? (
            <Text allowFontScaling={false} style={{ fontSize: 44, lineHeight: 54 }}>{value}</Text>
          ) : null}
        </View>
        <View
          className="absolute items-center justify-center rounded-full"
          style={{ right: -2, bottom: -2, width: BADGE, height: BADGE, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.surface, shadowColor: colors.textPrimary, shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}
        >
          <Ionicons name="pencil" size={14} color={colors.textPrimary} />
        </View>
      </Pressable>

      {value ? (
        <Pressable
          onPress={() => {
            haptics.select()
            onChange(null)
          }}
          disabled={disabled}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text className="font-sansMed text-xs" style={{ color: colors.textSecondary }}>Remove emoji</Text>
        </Pressable>
      ) : (
        <Text className="font-sans text-xs" style={{ color: colors.textMuted }}>Tap to add an emoji</Text>
      )}

      {/* Off-screen, not hidden: a hidden field can't take focus, and so couldn't raise the keyboard. */}
      <TextInput
        ref={input}
        value=""
        onChangeText={(text) => {
          const emoji = lastEmoji(text)
          if (!emoji) return
          haptics.select()
          onChange(emoji)
          input.current?.blur()
        }}
        autoCorrect={false}
        autoComplete="off"
        caretHidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -100 }}
      />
    </View>
  )
}
