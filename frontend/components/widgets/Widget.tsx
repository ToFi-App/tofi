import type { ComponentProps, ReactNode } from 'react'
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, newTabs, shadow } from '@/constants/theme'

/** Inter's tabular figures: digits all one width, so amounts line up without a monospace face. */
export const TABULAR = { fontVariant: ['tabular-nums' as const] }

interface WidgetProps {
  icon?: ComponentProps<typeof Ionicons>['name']
  title?: string
  /** The widget's own colour, on its icon and title. */
  color?: string
  /** A quiet word at the end of the title's line. */
  note?: string
  /** A chevron at the end of the title's line, for a widget that opens a page. */
  hasArrow?: boolean
  children?: ReactNode
  onPress?: () => void
  accessibilityLabel?: string
  /** The contents run to the card's sides, for rows that carry their own padding. */
  isFlush?: boolean
  /** Shares a row with another widget, at one height. */
  grow?: boolean
  style?: StyleProp<ViewStyle>
}

/** One thing worth knowing, on a white card: named in its own colour, over a single clear picture of it. */
export function Widget({ icon, title, color = colors.textPrimary, note, hasArrow, children, onPress, accessibilityLabel, isFlush, grow, style }: WidgetProps) {
  const body = (
    <View style={[shadow.lift, { borderRadius: newTabs.widgetRadius, backgroundColor: colors.surface, paddingVertical: 16, paddingHorizontal: isFlush ? 0 : 16 }, grow ? { flex: 1 } : null, style]}>
      {title ? (
        <View className={`flex-row items-center gap-1.5 ${isFlush ? 'px-4' : ''}`}>
          {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
          <Text className="shrink font-sansSemi text-base" style={{ color }} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {note ? <Text className="ml-auto font-sansMed text-sm text-textSecondary">{note}</Text> : null}
          {hasArrow ? (
            <View className="ml-auto">
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </View>
          ) : null}
        </View>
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
