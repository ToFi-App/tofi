import { createContext, useContext, useState, type ReactNode } from 'react'
import { Pressable, Text, View, type DimensionValue } from 'react-native'
import { useIsOnGlass } from '@/components/ui/OnGlass'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, hexToRgba, newTabs, newTabsType } from '@/constants/theme'
import { ScrollingText } from '@/components/ui/ScrollingText'

/** A row's corners: rounder than a rule, squarer than the app's cards. */
const ROW_RADIUS = 12

/**
 * Every row's mark — a logo, a monogram, a glyph — at one size, so names line up down any list. The
 * same as a GroupCard header's icon, so the header's mark heads the column under it.
 */
export const LIST_MARK_SIZE = 28

/**
 * The second line's height, pinned: a horizontal scroller has no height of its own to lay out
 * against. Sized to text-xs (11px).
 */
export const DETAIL_LINE_HEIGHT = 15

// A row's padding above and below, and its gap from mark to name. 10pt makes a 48pt row around the
// 28pt mark — tighter than main's 14, so a card of accounts stays compact — the same height as a
// GroupCard's header, so header and rows read as one rhythm.
const ROW_PADDING = 10
const MARK_GAP = 12

// The mark and name together take at most this share of the row, so a long name starts fading well
// short of the figures and the rest of the row belongs to them. Every list row, accounts and
// positions alike, so names fade at the same point down any list.
const NAME_AREA_MAX_WIDTH = '62%'

/**
 * True inside a card that already frames its rows (the Overview's AccountGroup): there a row drops
 * its own rim and is set off from the one above by a hairline instead, so the card reads as one list.
 */
export const ListCardInset = createContext(false)

/** The space under a standalone row; none inside a framing card, where the hairline splits the rows. */
export function useListCardGap() {
  return useContext(ListCardInset) ? undefined : 'pb-2'
}

/**
 * One row of the Net Worth tab's lists — an account, a position, a trade: a rounded tile with a thin
 * rim, the mark on the left, a name over a line of detail, and the figures on the right. Each row
 * stands on its own rather than sharing a card, so where one ends and the next begins is never in
 * doubt. Inside a card that frames its rows (ListCardInset), it's a flat row under a teal hairline —
 * none over the first, which sits right under the card's header band.
 *
 * Text that can run long — the name, and the line under it (a fund's full name) — scrolls sideways
 * and fades at whichever end has more to see (ScrollingText), never cut off with "…". This is the
 * app's one treatment for a name too long for its line: anything new that can outgrow its space
 * uses ScrollingText too, not numberOfLines. Each line carries the row's handlers on its own
 * Pressable: nested in this one alone, its scroller would never get the touch.
 *
 * The drag handlers of a reorderable list go on this same Pressable (see ReorderableList), never a
 * wrapper around it, or the long-press never reaches it. The pressed tint is kept in state rather
 * than a style function of `pressed`, which NativeWind's Pressable drops.
 */
export function ListCard({
  mark,
  title,
  subtitle,
  right,
  onPress,
  onLongPress,
  onPressOut,
  delayLongPress,
  accessibilityLabel,
  isFirst = false,
  showsPressed = true,
  nameAreaMaxWidth = NAME_AREA_MAX_WIDTH,
}: {
  mark: ReactNode
  title: string
  subtitle?: string | null
  right?: ReactNode
  onPress?: () => void
  onLongPress?: () => void
  onPressOut?: () => void
  delayLongPress?: number
  accessibilityLabel?: string
  /** The card's first row: inside a framing card it draws no hairline above it. */
  isFirst?: boolean
  /** Tints the row under a finger. The account rows go without, as they always have. */
  showsPressed?: boolean
  /** Caps the mark and name together, so a long name stops well short of the figures. 62% by default. */
  nameAreaMaxWidth?: DimensionValue
}) {
  const [pressedState, setIsPressed] = useState(false)
  const isPressed = showsPressed && pressedState
  const isInset = useContext(ListCardInset)
  // What's behind the name, which its fades are painted in: they must match it or show as a box.
  const isOnGlass = useIsOnGlass()
  const background = isOnGlass ? (isPressed ? hexToRgba(colors.surface, 0.4) : 'transparent') : isPressed ? colors.surfaceRaised : isInset ? colors.surface : colors.surfaceRow
  const press = {
    onPress,
    onLongPress,
    onPressIn: () => setIsPressed(true),
    onPressOut: () => {
      setIsPressed(false)
      onPressOut?.()
    },
    delayLongPress,
    disabled: !onPress && !onLongPress,
  }
  return (
    <Pressable
      {...press}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      className={isInset ? 'flex-row items-center justify-between px-4' : 'flex-row items-center justify-between px-3.5'}
      style={
        isInset
          ? // Opaque off glass: a row lifted to reorder slides over the others. ReorderableList backs a lifted one on it.
            {
              paddingVertical: ROW_PADDING,
              borderTopWidth: isFirst ? 0 : 1,
              borderColor: isOnGlass ? newTabs.glassRule : colors.primaryHairline,
              backgroundColor: background,
            }
          : { paddingVertical: ROW_PADDING, borderRadius: ROW_RADIUS, borderWidth: 1, borderColor: colors.borderCard, backgroundColor: background }
      }
    >
      <View className="flex-1 flex-row items-center" style={{ gap: MARK_GAP, maxWidth: nameAreaMaxWidth }}>
        {mark}
        <View className="flex-1 gap-0.5">
          <ScrollingText className="font-sansMed text-base text-textPrimary" pressProps={press} fadeColor={background}>
            {title}
          </ScrollingText>
          {subtitle ? (
            <ScrollingText
              className="font-sans text-xs text-textSecondary"
              textStyle={{ lineHeight: DETAIL_LINE_HEIGHT }}
              style={{ height: DETAIL_LINE_HEIGHT }}
              pressProps={press}
              fadeColor={background}
            >
              {subtitle}
            </ScrollingText>
          ) : null}
        </View>
      </View>
      {right ? (
        <View className="items-end gap-1" style={{ marginLeft: MARK_GAP }}>
          {right}
        </View>
      ) : null}
    </Pressable>
  )
}

/** The figure at the right of a ListCard, in tabular digits so a column of them lines up. */
export function ListCardValue({ children, color = colors.textPrimary }: { children: string; color?: string }) {
  return (
    <Text className="font-sansSemi text-base" style={{ color, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
      {children}
    </Text>
  )
}

/** A round mark for a row with no logo of its own: a letter on a soft tint of its group's colour. */
export function LetterMark({ letter, color, size = 36 }: { letter: string; color: string; size?: number }) {
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: hexToRgba(color, 0.1) }}
    >
      <Text className="font-sansSemi text-sm" style={{ color }}>
        {letter}
      </Text>
    </View>
  )
}

/** A list's heading inside the tab: the section's name, with room on the right for a total or a link. */
export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  const isNew = usePageTint() != null
  return (
    <View className="flex-row items-center justify-between">
      <Text className={isNew ? undefined : 'font-display text-md text-textPrimary'} style={isNew ? [newTabsType.small, { color: colors.textPrimary }] : undefined} accessibilityRole="header">
        {title}
      </Text>
      {right}
    </View>
  )
}
