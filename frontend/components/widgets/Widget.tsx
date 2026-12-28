import type { ReactNode } from 'react'
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { colors, newTabs, newTabsType, shadow } from '@/constants/theme'

/** Inter's tabular figures: digits all one width, so amounts line up without a monospace face. */
export const TABULAR = { fontVariant: ['tabular-nums' as const] }

interface WidgetProps {
  title?: string
  children?: ReactNode
  onPress?: () => void
  accessibilityLabel?: string
  /** The contents run to the card's sides, for rows that carry their own padding. */
  isFlush?: boolean
  /** Shares a row with another widget, at one height. */
  grow?: boolean
  style?: StyleProp<ViewStyle>
}

/** One thing worth knowing, on a white card: by name, over a single clear picture of it. */
export function Widget({ title, children, onPress, accessibilityLabel, isFlush, grow, style }: WidgetProps) {
  const body = (
    <View style={[shadow.lift, { borderRadius: newTabs.widgetRadius, backgroundColor: colors.surface, paddingVertical: 16, paddingHorizontal: isFlush ? 0 : 16 }, grow ? { flex: 1 } : null, style]}>
      {title ? (
        <Text className={isFlush ? 'px-4' : undefined} style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  )
  if (!onPress) {
    // Read as one thing where it has words of its own for the picture; otherwise piece by piece.
    return accessibilityLabel ? (
      <View accessible accessibilityLabel={accessibilityLabel} style={grow ? { flex: 1 } : undefined}>
        {body}
      </View>
    ) : grow ? (
      // Its padding outside the sharing, or it comes out wider than its neighbour.
      <View style={{ flex: 1 }}>{body}</View>
    ) : (
      body
    )
  }
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={grow ? { flex: 1 } : undefined}>
      {({ pressed }) => <View style={[{ opacity: pressed ? 0.8 : 1 }, grow ? { flex: 1 } : null]}>{body}</View>}
    </Pressable>
  )
}

/** Two widgets side by side. */
export function WidgetRow({ children }: { children: ReactNode }) {
  return <View className="flex-row gap-3">{children}</View>
}
