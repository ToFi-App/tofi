import { useRef } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { colors } from '@/constants/theme'
import { lastEmoji } from '@/lib/groups/emoji'
import { haptics } from '@/lib/ui/haptics'
import { GroupIcon } from './GroupIcon'

/**
 * A group's icon is an emoji, picked with the phone's own keyboard: the button focuses a hidden
 * field, and the first emoji typed into it becomes the icon and closes the keyboard. Anything that
 * isn't an emoji is ignored, so a stray letter does nothing.
 *
 * Neither iOS nor Android lets an app open the keyboard straight onto its emoji page, so it opens
 * wherever the person left it; the hint says where the emoji key is.
 */
export function GroupEmojiButton({ value, color, onChange, disabled = false }: { value: string | null; color: string; onChange: (icon: string | null) => void; disabled?: boolean }) {
  const input = useRef<TextInput>(null)

  return (
    <View className="flex-row items-center gap-3">
      <Pressable
        onPress={() => input.current?.focus()}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={value ? `Icon ${value}. Change emoji` : 'Choose an emoji'}
        className="flex-1 flex-row items-center gap-3 rounded-md border border-border px-3 py-2.5"
        style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}
      >
        <GroupIcon color={color} icon={value} size={44} />
        <View className="flex-1">
          <Text className="font-sansMed text-base text-textPrimary">{value ? 'Change emoji' : 'Choose an emoji'}</Text>
          <Text className="font-sans text-xs text-textSecondary">Tap 😀 or 🌐 on the keyboard</Text>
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
          accessibilityLabel="Remove emoji"
        >
          <Text className="font-sansMed text-sm" style={{ color: colors.textSecondary }}>Remove</Text>
        </Pressable>
      ) : null}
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
