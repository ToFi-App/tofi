import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { GROUP_COLORS } from '@/components/accounts/netWorthPalette'
import { GroupCard } from '@/components/networth/GroupCard'
import { usePageTint } from '@/components/widgets/PageTint'
import { formatMaskableAmount } from '@/lib/format/money'

/**
 * Each kind of money's mark and header colours. Cash and investments wear the colours their header
 * bands always had (GROUP_COLORS, the holdings map's scale): warm grey and blue, the band in the
 * lighter shade and the words in the deeper. A grey band takes twice the tint, or it barely shows.
 * What's owed stays rose. The redesigned page has a tint of its own, so its bands are deeper, about as far as the words
 * on grey and blue stay readable (4.5:1).
 */
export const GROUP_MARKS = {
  cash: { icon: 'wallet-outline', color: GROUP_COLORS.cash.fill, bandOpacity: 0.2, newBandOpacity: 0.6, textColor: GROUP_COLORS.cash.text },
  investments: { icon: 'trending-up', color: GROUP_COLORS.investment.fill, bandOpacity: 0.1, newBandOpacity: 0.5, textColor: GROUP_COLORS.investment.text },
  credit: { icon: 'card-outline', color: colors.expense, bandOpacity: undefined, newBandOpacity: 0.4, textColor: colors.textPrimary },
} as const

export type AccountGroupKind = keyof typeof GROUP_MARKS

/**
 * One kind of money on the Overview — cash, investments, credit — as a GroupCard: its mark, name and
 * total on the header line, and its accounts under it. Tapping the header folds the card down to it.
 */
export function AccountGroup({
  kind,
  title,
  total,
  isMasked,
  isOpen,
  onToggle,
  children,
}: {
  kind: AccountGroupKind
  title: string
  total: number
  isMasked: boolean
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const mark = GROUP_MARKS[kind]
  const isNew = usePageTint() != null
  return (
    <GroupCard
      icon={mark.icon}
      color={mark.color}
      bandOpacity={isNew ? mark.newBandOpacity : mark.bandOpacity}
      textColor={mark.textColor}
      title={title}
      onPress={onToggle}
      accessibilityLabel={`${title}, ${formatMaskableAmount(total, isMasked)}`}
      accessibilityState={{ expanded: isOpen }}
      right={
        <>
          <Text className="font-sansSemi text-sm" style={{ color: mark.textColor, fontVariant: ['tabular-nums'] }}>
            {formatMaskableAmount(total, isMasked)}
          </Text>
          <Ionicons name={isOpen ? 'chevron-down' : 'chevron-forward'} size={13} color={isNew ? mark.textColor : colors.textMuted} />
        </>
      }
    >
      {isOpen ? children : null}
    </GroupCard>
  )
}
