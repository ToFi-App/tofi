import type { ComponentProps, ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import type { Ionicons } from '@expo/vector-icons'
import { blendOver, borderRadius, colors, hexToRgba, shadow } from '@/constants/theme'
import { GlassPane } from '@/components/ui/GlassPane'
import { usePageTint } from '@/components/widgets/PageTint'
import { TintedIcon } from '@/components/ui/TintedIcon'
import { ScrollingText } from '@/components/ui/ScrollingText'
import { DETAIL_LINE_HEIGHT, LIST_MARK_SIZE, ListCardInset } from '@/components/networth/ListCard'

/** How strongly the header band takes the list's colour, by default: enough to set it apart, not to shout. */
const HEADER_TINT = 0.08

/**
 * A list on the Net Worth tab as one white card: a header band washed in the list's colour — its mark
 * on a white disc, its name, and room on the right for a total or a caption — over its rows, which
 * go flat and hairline-split in here (ListCardInset). The Overview's account groups and the
 * Investments view's lists share it, so the two views read as one.
 */
export function GroupCard({
  icon,
  mark,
  color,
  bandOpacity = HEADER_TINT,
  textColor = colors.textPrimary,
  title,
  titleAccessory,
  subtitle,
  right,
  onPress,
  accessibilityLabel,
  accessibilityState,
  children,
}: {
  /** The header's glyph, on a white disc. */
  icon?: ComponentProps<typeof Ionicons>['name']
  /** A mark of its own in place of `icon`, such as an account's logo. */
  mark?: ReactNode
  color: string
  /** How strongly the header band takes `color`. A grey needs more than a hue to show at all. */
  bandOpacity?: number
  /** The header's words, in a deeper shade of `color` where the band wants it. */
  textColor?: string
  title: string
  /** Beside the title, such as an account's share of the whole. */
  titleAccessory?: ReactNode
  /** A line under the title, in a row's detail style, such as how many positions an account holds. */
  subtitle?: string
  right?: ReactNode
  /** Makes the header a button, e.g. to fold the card down to it. */
  onPress?: () => void
  accessibilityLabel?: string
  accessibilityState?: { expanded?: boolean }
  /** The rows; none leaves just the header line. */
  children?: ReactNode
}) {
  // The header's own colour, so it reads as the card's label rather than one more row. Solid rather
  // than see-through, so a long title's fade can be painted in exactly it.
  // With new-tabs on the card is glass, over the page's hills, and the band a tint on it.
  const isGlass = usePageTint() != null
  const band = isGlass ? hexToRgba(color, bandOpacity) : blendOver(color, bandOpacity, colors.surface)
  const header = (
    <>
      {mark ?? (icon ? <TintedIcon name={icon} color={color} size={LIST_MARK_SIZE} background={colors.surface} /> : null)}
      {/* A long title scrolls and fades like a row's name (ScrollingText), never cut off. */}
      <View className="flex-1 gap-0.5" accessibilityRole={onPress ? undefined : 'header'}>
        <View className="flex-row items-center gap-1.5">
          <View className="shrink">
            <ScrollingText
              className="font-sansSemi text-base"
              textStyle={{ color: textColor }}
              pressProps={onPress ? { onPress } : undefined}
              fadeColor={band}
            >
              {title}
            </ScrollingText>
          </View>
          {titleAccessory}
        </View>
        {subtitle ? (
          <ScrollingText
            className="font-sans text-xs text-textSecondary"
            textStyle={{ lineHeight: DETAIL_LINE_HEIGHT }}
            style={{ height: DETAIL_LINE_HEIGHT }}
            pressProps={onPress ? { onPress } : undefined}
            fadeColor={band}
          >
            {subtitle}
          </ScrollingText>
        ) : null}
      </View>
      {right}
    </>
  )
  const contents = (
    <>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={accessibilityState}
          className="flex-row items-center gap-2.5 px-4 py-2.5"
          style={{ backgroundColor: band }}
        >
          {header}
        </Pressable>
      ) : (
        <View className="flex-row items-center gap-2.5 px-4 py-2.5" style={{ backgroundColor: band }}>
          {header}
        </View>
      )}
      {children ? <ListCardInset.Provider value>{children}</ListCardInset.Provider> : null}
    </>
  )
  if (isGlass) {
    return (
      <GlassPane look="thin" radius={borderRadius.lg}>
        <View className="overflow-hidden" style={{ borderRadius: borderRadius.lg }}>
          {contents}
        </View>
      </GlassPane>
    )
  }
  return (
    // The shadow sits on its own wrapper: iOS drops the shadow of a view that clips, and the inner
    // view clips so a pressed row's tint follows the card's rounded corners.
    <View style={[shadow.sm, { borderRadius: borderRadius.md, backgroundColor: colors.surface }]}>
      <View className="overflow-hidden bg-surface" style={{ borderRadius: borderRadius.md }}>
        {contents}
      </View>
    </View>
  )
}
