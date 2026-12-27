import { useMemo } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { colors, flowColors } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useBalanceTrend } from '@/hooks/useBalanceTrend'
import { DetailBody, usePane } from '@/components/layout/MasterDetail'
import { ChangeLabel } from '@/components/networth/ChangeLabel'
import { GroupCard } from '@/components/networth/GroupCard'
import { FreshnessInfo } from '@/components/investments/FreshnessInfo'
import { RecentTransactions } from '@/components/transactions/RecentTransactions'
import { useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { MaskToggle } from '@/components/ui/MaskToggle'
import { changeText } from '@/lib/accounts/changeText'
import { CASH_ON_HAND_KEY } from '@/lib/accounts/composition'
import { accountGain, holdingsPricedAsOf } from '@/lib/accounts/holdings'
import { isInvestmentAccount, isLiabilityAccount } from '@/lib/accounts/netWorth'
import { formatMaskableAmount } from '@/lib/format/money'
import type { Account, Holding } from '@/types/domain'
import { AccountIcon } from './AccountRow'
import { CASH_ROW_ID, openInvestments } from './accountRoutes'
import type { AccountsData } from './AccountsScreen'
import { BalanceTrendChart } from './BalanceTrendChart'
import { HoldingRows } from './HoldingRows'

const TABULAR = { fontVariant: ['tabular-nums' as const] }

/** One account: its balance and how it has moved, then what it holds or what went through it. */
export function AccountDetail({ data, accountId }: { data: AccountsData; accountId: string }) {
  const { portfolio, accounts, totals, feed, categoryById, feedIsLoading } = data
  const { isMasked } = useAmountsMasked()
  const pane = usePane()
  const isCash = accountId === CASH_ROW_ID
  const account = isCash ? null : (accounts.find((a) => a.account_id === accountId) ?? null)
  const isDebt = account !== null && isLiabilityAccount(account)
  const isInvestment = account !== null && isInvestmentAccount(account)
  const trend = useBalanceTrend({
    accounts,
    feed,
    investmentHistories: portfolio.histories,
    only: isCash ? CASH_ON_HAND_KEY : accountId,
    isDebt,
  })
  const { openNewManual } = useTransactionEditorActions()
  // Kept between renders: reading along the chart re-renders this for every point.
  const items = useMemo(
    () => feed.filter((item) => (isCash ? item.source === 'manual' : item.accountId === accountId)),
    [feed, isCash, accountId],
  )

  if (!isCash && !account) return null
  const balance = account ? (account.balances?.current ?? 0) : totals.cashOnHand
  const variant = isCash ? 'cashOnHand' : isDebt ? 'credit' : isInvestment ? 'investment' : 'cash'

  return (
    <DetailBody>
      <View className="flex-row items-center gap-3">
        <AccountIcon logo={account?.institutionLogo} variant={variant} itemId={account?.itemId} size={40} />
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-xl text-textPrimary" accessibilityRole="header">
            {account?.name ?? 'Cash'}
          </Text>
          <Text className="font-sansMed text-sm text-textPrimary">{subtitleFor(account)}</Text>
        </View>
        {/* Only the built-in Cash row can take new entries: a linked account's history is the bank's. */}
        {isCash ? (
          <Pressable onPress={openNewManual} accessibilityRole="button" accessibilityLabel="Add cash transaction" hitSlop={10}>
            <Ionicons name="add-circle-outline" size={26} color={colors.textPrimary} />
          </Pressable>
        ) : null}
      </View>

      <View className="gap-1.5">
        <View className="flex-row">
          <MaskToggle color={colors.textSecondary}>
            <Text
              className="shrink font-display text-3xl text-textPrimary"
              style={[TABULAR, { letterSpacing: -0.8 }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {/* The balance itself at rest; the history's figure only while a day on it is being read. */}
              {formatMaskableAmount(trend.selectedIndex != null ? (trend.value ?? balance) : balance, isMasked)}
            </Text>
          </MaskToggle>
        </View>
        {trend.change ? (
          <ChangeLabel change={trend.change.amount} text={changeText(trend.change, isMasked)} isGood={trend.change.isGood} />
        ) : null}
      </View>

      <View style={{ marginLeft: -pane.left, marginRight: -pane.right }}>
        <BalanceTrendChart trend={trend} isLoading={feedIsLoading} />
      </View>

      {isInvestment ? (
        <InvestmentHoldings
          account={account}
          holdings={portfolio.holdingsByAccount.get(accountId)}
          hasFailed={portfolio.failedHoldings.has(accountId)}
          isMasked={isMasked}
        />
      ) : (
        <RecentTransactions
          items={items}
          categoryById={categoryById}
          emptyLabel={isCash ? 'No cash transactions yet' : 'No transactions for this account'}
        />
      )}
    </DetailBody>
  )
}

/** Whose account it is, and the last digits of its number when the bank gives them. */
function subtitleFor(account: Account | null): string {
  if (!account) return 'Added by hand'
  return account.mask ? `${account.institutionName} ··${account.mask}` : account.institutionName
}

/** An investment account's positions, and what they've gained on what they cost, where the brokerage says. */
function InvestmentHoldings({
  account,
  holdings,
  hasFailed,
  isMasked,
}: {
  account: Account
  holdings: Holding[] | undefined
  hasFailed: boolean
  isMasked: boolean
}) {
  const router = useRouter()
  const accountId = account.account_id
  const gain = holdings ? accountGain(holdings) : null
  const cost = holdings?.reduce((sum, h) => sum + (h.costBasis ?? 0), 0) ?? 0

  return (
    <View className="gap-4">
      {gain && cost > 0 ? (
        <View className="flex-row justify-between rounded-xl bg-surfaceRaised p-4">
          <View className="gap-1">
            <Text className="font-sans text-xs text-textPrimary">Unrealized gain</Text>
            <ChangeLabel change={gain.gain} text={changeText({ amount: gain.gain, pct: gain.pct }, isMasked)} />
          </View>
          <View className="items-end gap-1">
            <Text className="font-sans text-xs text-textPrimary">Cost basis</Text>
            <Text className="font-sansSemi text-sm text-textPrimary" style={TABULAR}>
              {formatMaskableAmount(cost, isMasked)}
            </Text>
          </View>
        </View>
      ) : null}

      {hasFailed ? (
        <Text className="py-4 text-center font-sans text-sm text-textPrimary">Couldn&apos;t load holdings.</Text>
      ) : !holdings ? (
        <View className="items-center py-6">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : holdings.length === 0 ? (
        <Text className="py-4 text-center font-sans text-sm text-textPrimary">No holdings to show</Text>
      ) : (
        <GroupCard
          icon="list"
          color={flowColors.invested}
          title="Holdings"
          right={<FreshnessInfo itemIds={[account.itemId]} pricedAsOf={holdingsPricedAsOf(holdings)} />}
        >
          <HoldingRows
            holdings={holdings}
            isMasked={isMasked}
            onOpen={(securityId) => router.push({ pathname: '/(tabs)/accounts/holding', params: { securityId, accountId } })}
          />
        </GroupCard>
      )}

      {/* The account on the Investments page: its movers, allocation and transfers. */}
      <Pressable
        onPress={() => openInvestments(accountId)}
        accessibilityRole="button"
        className="flex-row items-center justify-between rounded-xl px-4 py-3.5 active:opacity-70"
        style={{ borderWidth: 1, borderColor: colors.borderCard }}
      >
        <Text className="font-sansSemi text-base text-textPrimary">Performance and transfers</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textPrimary} />
      </Pressable>
    </View>
  )
}
