import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { usePageTint, usePageTopColor } from '@/components/widgets/PageTint'
import { colors, newTabsType, shadow } from '@/constants/theme'
import { BarEdgeFade } from '@/components/ui/BarEdgeFade'
import { setNetWorthScope, useNetWorthScope, type NetWorthScope } from '@/hooks/useNetWorthScope'
import { setInvestmentAccountFilter } from '@/hooks/useInvestmentAccountFilter'
import { useIsScrolledPast } from '@/hooks/useScrollPosition'
import type { ScrollPosition } from '@/lib/ui/scrollPosition'
import { haptics } from '@/lib/ui/haptics'

/**
 * Investments as a tab (or a swipe) opens it: all of them. An account row on the Overview opens it
 * filtered to that account, and that filter shouldn't still be standing the next time you come back
 * this way.
 */
export function showAllInvestments() {
  setInvestmentAccountFilter(null)
  setNetWorthScope('investments')
}

const VIEWS: Array<{ scope: NetWorthScope; title: string }> = [
  { scope: 'overview', title: 'Overview' },
  { scope: 'investments', title: 'Investments' },
]

/**
 * The top of the Net Worth tab, pinned as the page scrolls (each view's ScrollView sticks it): the
 * two views as tabs, one tap apart, the one showing in black and the other in grey, and the view's
 * own button at the right end — adding an account, the account filter. Both tabs keep one face and
 * weight, so switching never shifts the second one sideways. The views are also a swipe apart
 * (SwipeViews). Pinned, it looks like Home's collapsed calendar: solid in the page's colour, with the
 * same soft edge below (BarEdgeFade) so the page fades out under it rather than being cut off.
 */
export function NetWorthHeader({ actions, position }: { actions?: ReactNode; position: ScrollPosition }) {
  const [scope] = useNetWorthScope()
  const pageColor = usePageTopColor()
  const isNew = usePageTint() != null
  const choose = (next: NetWorthScope) => {
    if (next === scope) return
    haptics.select()
    if (next === 'investments') showAllInvestments()
    else setNetWorthScope('overview')
  }

  return (
    <View
      className="flex-row items-center justify-between pl-5 pr-4"
      // At least a button's height, so the row doesn't shrink on a view with no button.
      style={{ minHeight: 44, backgroundColor: pageColor }}
      accessibilityRole="tablist"
    >
      <View className="flex-row items-center gap-5">
        {VIEWS.map((view) => {
          const isCurrent = view.scope === scope
          return (
            <Pressable
              key={view.scope}
              onPress={() => choose(view.scope)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isCurrent }}
              hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
            >
              <Text
                className={isNew ? undefined : 'font-display text-md'}
                style={[isNew && newTabsType.small, { color: isCurrent ? colors.textPrimary : isNew ? colors.textSecondary : colors.textMuted }]}
              >
                {view.title}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {/* The buttons' 44pt targets overhang their 36pt rims by 4pt, so with 16pt of padding the rims
          line up with the screen's 20pt edge. */}
      <View className="flex-row items-center">{actions}</View>
      <ScrolledEdgeFade position={position} />
    </View>
  )
}

/**
 * Only once the page has scrolled under it: at rest, the fade would dim the top of the balance. A piece of its own,
 * following the scroll by itself, so the first touch of a scroll draws this again and not the whole page.
 */
function ScrolledEdgeFade({ position }: { position: ScrollPosition }) {
  return <BarEdgeFade top="100%" visible={useIsScrolledPast(position, 0)} />
}

/** A round outlined button for the header's right end, sized to the 44pt touch target. */
export function HeaderIconButton({
  onPress,
  accessibilityLabel,
  disabled,
  children,
}: {
  onPress: () => void
  accessibilityLabel: string
  disabled?: boolean
  children: ReactNode
}) {
  const isNew = usePageTint() != null
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className="items-center justify-center"
      style={{ width: 44, height: 44 }}
    >
      <View
        className="items-center justify-center rounded-full"
        style={
          isNew
            ? { width: 40, height: 40, backgroundColor: colors.surface, ...shadow.chip }
            : { width: 36, height: 36, borderWidth: 1, borderColor: colors.borderCard }
        }
      >
        {children}
      </View>
    </Pressable>
  )
}
