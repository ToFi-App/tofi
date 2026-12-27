import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { DetailBody } from '@/components/layout/MasterDetail'

/**
 * One Settings page, in the detail pane: its name, a plus for the pages that add something, and its
 * cards. The plus sits here rather than in the native header, which the list shares with two panes up.
 */
export function SettingsPage({
  title,
  add,
  isLoading = false,
  children,
}: {
  title: string
  add?: { label: string; onPress: () => void; disabled?: boolean }
  isLoading?: boolean
  children?: ReactNode
}) {
  return (
    <DetailBody gap={16}>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 font-display text-xl text-textPrimary" accessibilityRole="header">
          {title}
        </Text>
        {add ? (
          <Pressable
            onPress={add.onPress}
            disabled={add.disabled}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={add.label}
            style={{ opacity: add.disabled ? 0.4 : 1 }}
          >
            <Ionicons name="add" size={28} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {isLoading ? (
        <View className="items-center py-8">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        children
      )}
    </DetailBody>
  )
}
