import { useState } from 'react'
import { Linking, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, heroGradient } from '@/constants/theme'
import { useAccountOrder } from '@/hooks/useAccountOrder'
import type { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useBalanceTrend } from '@/hooks/useBalanceTrend'
import { Hero, Sheet } from '@/components/layout/Hero'
import { usePane } from '@/components/layout/MasterDetail'
import { AccountGroup, GROUP_MARKS, type AccountGroupKind } from '@/components/networth/AccountGroup'
import { ChangeLabel } from '@/components/networth/ChangeLabel'
import { SectionTitle } from '@/components/networth/ListCard'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { MaskToggle } from '@/components/ui/MaskToggle'
import { changeText } from '@/lib/accounts/changeText'
import { formatMaskableAmount } from '@/lib/format/money'
import type { Account } from '@/types/domain'
import { AccountRow } from './AccountRow'
import { CASH_ROW_ID } from './accountRoutes'
import type { AccountsData } from './AccountsScreen'
import { BalanceTrendChart } from './BalanceTrendChart'
import { ReorderableList } from './ReorderableList'

const TABULAR = { fontVariant: ['tabular-nums' as const] }

/** Accounts' list pane: net worth on the mint hero, its history, then every account by kind. */
export function AccountsList({
  data,
  addAccount,
  selectedId,
  onSelect,
  onDragStateChange,
}: {
  data: AccountsData
  addAccount: ReturnType<typeof useAddAccountFlow>
  selectedId: string | null
  onSelect: (accountId: string) => void
  onDragStateChange: (isDragging: boolean) => void
}) {
  const { portfolio, accounts, cashAccounts, creditAccounts, totals, feed, feedIsLoading } = data
  const { investmentAccounts } = portfolio
  const isLoading = portfolio.accounts.isLoading
  const { isMasked } = useAmountsMasked()
  const pane = usePane()
  const accountOrder = useAccountOrder()
  const trend = useBalanceTrend({ accounts, feed, investmentHistories: portfolio.histories })
  const [closed, setClosed] = useState<Partial<Record<AccountGroupKind, boolean>>>({})

  const investmentsTotal = investmentAccounts.reduce((sum, a) => sum + (a.balances?.current ?? 0), 0)
  // totalAssets includes cash on hand, whose row sits in the Cash group.
  const groupTotals: Record<AccountGroupKind, number> = {
    cash: totals.totalAssets - investmentsTotal,
    investments: investmentsTotal,
    credit: totals.totalLiabilities,
  }

  const rows = (list: Account[], variant: 'cash' | 'investment' | 'credit') => (
    <ReorderableList
      items={list}
      keyExtractor={(account) => account.account_id}
      onDragStateChange={onDragStateChange}
      onReorder={(next) => accountOrder.setOrder(next.map((a) => a.account_id))}
      renderItem={(account, { handlers }) => (
        <AccountRow
          isFirst={account === list[0]}
          name={account.name}
          balance={account.balances?.current ?? 0}
          variant={variant}
          limit={variant === 'credit' ? (account.balances?.limit ?? null) : null}
          logo={account.institutionLogo}
          itemId={account.itemId}
          isMasked={isMasked}
          selected={account.account_id === selectedId}
          onPress={() => onSelect(account.account_id)}
          {...handlers}
        />
      )}
    />
  )
  const group = (kind: AccountGroupKind, title: string, children: React.ReactNode) => (
    <AccountGroup
      kind={kind}
      title={title}
      total={groupTotals[kind]}
      isMasked={isMasked}
      isOpen={!closed[kind]}
      onToggle={() => setClosed((now) => ({ ...now, [kind]: !now[kind] }))}
    >
      {children}
    </AccountGroup>
  )

  return (
    <>
      <Hero>
        <Text className="font-display text-xl" style={{ color: heroGradient.ink }} accessibilityRole="header">
          Accounts
        </Text>
        <View className="items-center gap-2">
          <Text className="font-sansSemi text-sm" style={{ color: heroGradient.ink }}>
            Net worth
          </Text>
          <View className="flex-row items-center">
            <MaskToggle color={heroGradient.ink}>
              {isLoading ? (
                <View className="h-10 w-44 rounded-md bg-surfaceRaised" />
              ) : (
                <Text
                  className="shrink font-display text-3xl"
                  style={[TABULAR, { color: heroGradient.ink, letterSpacing: -0.8 }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatMaskableAmount(trend.value ?? totals.netWorth, isMasked)}
                </Text>
              )}
            </MaskToggle>
          </View>
          {trend.change ? (
            <View className="rounded-full px-3 py-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.75)' }}>
              <ChangeLabel change={trend.change.amount} text={changeText(trend.change, isMasked)} />
            </View>
          ) : null}
        </View>
        <View className="flex-row justify-between">
          <HeroFigure label="Total assets" value={formatMaskableAmount(totals.totalAssets, isMasked)} />
          <HeroFigure label="Total liabilities" value={formatMaskableAmount(totals.totalLiabilities, isMasked)} alignRight />
        </View>
      </Hero>

      <Sheet>
        {addAccount.error ? <ErrorBanner message={addAccount.error} onDismiss={() => addAccount.setError(null)} /> : null}
        {/* A failed reorder has already been rolled back to the server's order in the cache, so this
            explains a move the user watched snap back rather than announcing a failure they can't see. */}
        {accountOrder.error ? (
          <ErrorBanner message="Couldn't save the new account order." onDismiss={accountOrder.resetError} />
        ) : null}
        {/* Per-institution failures. The rest of the screen is live, so these are shown inline. */}
        {portfolio.accounts.itemErrors.map((itemError) => (
          <ItemErrorCard
            key={itemError.itemId}
            itemError={itemError}
            isConnecting={addAccount.isConnecting}
            onReconnect={() => addAccount.repairConnection(itemError.itemId)}
          />
        ))}

        {/* Edge to edge, past the pane's padding. */}
        <View style={{ marginLeft: -pane.left, marginRight: -pane.right }}>
          <BalanceTrendChart trend={trend} isLoading={isLoading || feedIsLoading} />
        </View>

        <Composition totals={groupTotals} />

        {/* Cash is always there: its built-in Cash row is present even with nothing linked. */}
        <View className="gap-4">
          <SectionTitle title="Your accounts" />
          {group(
            'cash',
            'Cash',
            <View>
              {rows(cashAccounts, 'cash')}
              <AccountRow
                isFirst={cashAccounts.length === 0}
                name="Cash"
                balance={totals.cashOnHand}
                variant="cashOnHand"
                isMasked={isMasked}
                selected={selectedId === CASH_ROW_ID}
                onPress={() => onSelect(CASH_ROW_ID)}
              />
            </View>,
          )}
          {investmentAccounts.length > 0 ? group('investments', 'Investments', rows(investmentAccounts, 'investment')) : null}
          {creditAccounts.length > 0 ? group('credit', 'Credit', rows(creditAccounts, 'credit')) : null}
        </View>
      </Sheet>
    </>
  )
}

function HeroFigure({ label, value, alignRight = false }: { label: string; value: string; alignRight?: boolean }) {
  return (
    <View className={alignRight ? 'items-end gap-0.5' : 'gap-0.5'}>
      <Text className="font-sans text-xs" style={{ color: heroGradient.ink }}>
        {label}
      </Text>
      <Text className="font-sansSemi text-base" style={[TABULAR, { color: heroGradient.ink }]}>
        {value}
      </Text>
    </View>
  )
}

const KINDS: Array<{ kind: AccountGroupKind; title: string }> = [
  { kind: 'cash', title: 'Cash' },
  { kind: 'investments', title: 'Investments' },
  { kind: 'credit', title: 'Credit' },
]

/** How everything splits between the kinds of money, as one bar in their groups' colours. */
function Composition({ totals }: { totals: Record<AccountGroupKind, number> }) {
  const parts = KINDS.filter(({ kind }) => totals[kind] > 0)
  const gross = parts.reduce((sum, { kind }) => sum + totals[kind], 0)
  if (parts.length < 2) return null
  return (
    <View className="gap-2.5">
      <View className="flex-row overflow-hidden rounded-full" style={{ height: 8, gap: 2 }}>
        {parts.map(({ kind }) => (
          <View key={kind} style={{ flex: totals[kind] / gross, backgroundColor: GROUP_MARKS[kind].color }} />
        ))}
      </View>
      <View className="flex-row flex-wrap justify-between" style={{ columnGap: 12, rowGap: 6 }}>
        {parts.map(({ kind, title }) => (
          <View key={kind} className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: GROUP_MARKS[kind].color }} />
            <Text className="font-sans text-sm text-textPrimary">
              {title} <Text className="font-sansSemi">{Math.round((totals[kind] / gross) * 100)}%</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

/** An institution that couldn't be loaded, and the way to fix it. */
function ItemErrorCard({
  itemError,
  isConnecting,
  onReconnect,
}: {
  itemError: AccountsData['portfolio']['accounts']['itemErrors'][number]
  isConnecting: boolean
  onReconnect: () => void
}) {
  // "Reconnect" means Plaid Link update mode, which has no meaning for Apple accounts — FinanceKit
  // access can only be restored in iOS Settings, and the app cannot request it again once denied.
  const isApple = itemError.kind === 'financekit'
  return (
    <View className="flex-row items-start gap-2 rounded-xl bg-surface p-4" style={{ borderWidth: 1, borderColor: colors.borderCard }}>
      <Ionicons name="warning-outline" size={16} color={colors.expense} />
      <View className="flex-1 gap-1">
        <Text className="font-sansMed text-sm text-textPrimary">Couldn&apos;t load {itemError.institutionName}</Text>
        <Text className="font-sans text-xs leading-4 text-textPrimary">Its balances and transactions are out of date.</Text>
        <Pressable
          onPress={isApple ? () => void Linking.openSettings() : onReconnect}
          disabled={!isApple && isConnecting}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isApple ? 'Open Settings to restore access to your Apple accounts' : `Reconnect ${itemError.institutionName}`}
          className="pt-1"
        >
          <Text className="font-sansMed text-xs text-primary">{isApple ? 'Open Settings' : 'Reconnect'}</Text>
        </Pressable>
      </View>
    </View>
  )
}
