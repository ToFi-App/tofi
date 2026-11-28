import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { AccountGlyph } from '@/components/accounts/AccountGlyph'
import { LIST_MARK_SIZE } from '@/components/networth/ListCard'
import { GroupCard } from '@/components/networth/GroupCard'
import { HoldingRows, type HoldingChange } from '@/components/accounts/HoldingRows'
import { ChangeLabel } from '@/components/networth/ChangeLabel'
import { assetClass, formatGainPct } from '@/lib/accounts/holdings'
import { formatMaskableAmount } from '@/lib/format/money'
import type { Holding } from '@/types/domain'

export interface AccountSummaryRow {
  accountId: string
  name: string
  logo: string | null
  icon: { name: string; color: string }
  value: number
  /** Gain over the chart's window (trend) or the account's total return (breakdown); null when unknown. */
  gain: { gain: number; pct: number | null } | null
  holdings: Holding[]
}

/**
 * Every account behind the portfolio, largest first, each its own card closed to one line — its
 * logo, name, value and how it did — and each opening in place onto its own positions, then a link
 * to the account's own view. How an account is doing comes first; what's inside it is the second
 * look, one tap down, without leaving the page. Each header is plain white, the account's share of
 * the whole beside its name and how many positions it holds under it.
 */
export function AccountList({
  rows,
  isMasked,
  changeFor,
  weightOf,
  onOpenHolding,
  onOpenAccount,
}: {
  rows: AccountSummaryRow[]
  isMasked: boolean
  /** Each position's change over the chart's window, read against its own account's trades. */
  changeFor?: (holding: Holding, accountId: string) => HoldingChange | null
  /** Each position's share of the whole portfolio: the allocation view's reading, in place of a change. */
  weightOf?: (holding: Holding) => number
  /** Opens a position as held in that one account, so its page reads only that account's shares and trades. */
  onOpenHolding: (securityId: string, accountId: string) => void
  onOpenAccount: (accountId: string) => void
}) {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set())
  const toggle = (accountId: string) =>
    setOpenIds((current) => {
      const next = new Set(current)
      if (next.has(accountId)) next.delete(accountId)
      else next.add(accountId)
      return next
    })
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0)

  return (
    <View className="gap-4">
      {rows.map((row) => {
        const { gain } = row
        const isOpen = openIds.has(row.accountId)
        const count = row.holdings.length
        return (
          <GroupCard
            key={row.accountId}
            mark={<AccountGlyph logo={row.logo} icon={row.icon} size={LIST_MARK_SIZE} background={colors.surface} />}
            color={colors.surface}
            bandOpacity={0}
            title={row.name}
            titleAccessory={<SharePill share={total > 0 ? Math.max(0, row.value) / total : 0} />}
            subtitle={`${count} ${count === 1 ? 'position' : 'positions'}`}
            onPress={() => toggle(row.accountId)}
            accessibilityLabel={`${row.name}, ${formatMaskableAmount(row.value, isMasked)}, ${isOpen ? 'hide' : 'show'} positions`}
            accessibilityState={{ expanded: isOpen }}
            right={
              <>
                <View className="items-end gap-0.5">
                  <Text className="font-sansSemi text-sm text-textPrimary" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatMaskableAmount(row.value, isMasked)}
                  </Text>
                  {gain && gain.gain !== 0 ? (
                    <ChangeLabel
                      change={gain.gain}
                      text={gain.pct != null ? formatGainPct(gain.pct) : formatMaskableAmount(Math.abs(gain.gain), isMasked)}
                      size="xs"
                    />
                  ) : null}
                </View>
                <Ionicons name={isOpen ? 'chevron-down' : 'chevron-forward'} size={13} color={colors.textMuted} />
              </>
            }
          >
            {isOpen ? (
              // A rule under the header: with no band of its own, it would run into the first position.
              <View style={{ borderTopWidth: 1, borderColor: colors.primaryHairline }}>
                {count > 0 ? (
                  <HoldingRows
                    holdings={row.holdings}
                    isMasked={isMasked}
                    onOpen={(securityId) => onOpenHolding(securityId, row.accountId)}
                    changeFor={changeFor ? (holding) => changeFor(holding, row.accountId) : undefined}
                    weightOf={weightOf}
                  />
                ) : (
                  <Text className="px-4 py-3.5 font-sansMed text-sm text-textSecondary">No positions</Text>
                )}
                <Pressable
                  onPress={() => onOpenAccount(row.accountId)}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${row.name}`}
                  className="flex-row items-center justify-between px-4 py-3"
                  style={{ borderTopWidth: 1, borderColor: colors.primaryHairline }}
                >
                  <Text className="font-sansSemi text-base text-primary">View account</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                </Pressable>
              </View>
            ) : null}
          </GroupCard>
        )
      })}
    </View>
  )
}

/** An account's share of the whole portfolio, as a quiet pill beside its name. */
function SharePill({ share }: { share: number }) {
  return (
    <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: colors.surfaceRaised }}>
      <Text className="font-sansSemi text-xs text-textPrimary">{percent(share)}</Text>
    </View>
  )
}

/**
 * What the portfolio is made of, by asset class: one bar cut into each class's share in the asset
 * classes' own colours, and the classes named under it with their shares, largest first. The
 * colours say what a holding is, never how it did, so nothing here is green or red.
 */
export function AssetAllocation({ holdings }: { holdings: Holding[] }) {
  const byClass = new Map<string, { cls: ReturnType<typeof assetClass>; value: number }>()
  for (const holding of holdings) {
    const cls = assetClass(holding.type)
    const entry = byClass.get(cls.key) ?? { cls, value: 0 }
    entry.value += Math.max(0, holding.institutionValue ?? 0)
    byClass.set(cls.key, entry)
  }
  const classes = [...byClass.values()].filter((c) => c.value > 0).sort((a, b) => b.value - a.value)
  const total = classes.reduce((sum, c) => sum + c.value, 0)
  if (total <= 0) return null

  return (
    <View className="gap-3">
      <View className="flex-row overflow-hidden rounded-full" style={{ height: 10, gap: 2 }}>
        {classes.map(({ cls, value }) => (
          <View key={cls.key} style={{ flex: value, backgroundColor: cls.color }} />
        ))}
      </View>
      <View className="flex-row flex-wrap" style={{ columnGap: 16, rowGap: 6 }}>
        {classes.map(({ cls, value }) => (
          <View key={cls.key} className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cls.color }} />
            <Text className="font-sansMed text-sm text-textPrimary">{cls.label}</Text>
            <Text className="font-sansMed text-sm text-textSecondary">{percent(value / total)}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function percent(share: number): string {
  return share > 0 && share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`
}
