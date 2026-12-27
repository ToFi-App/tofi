import { useMemo } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import { colors, pageBackdrop } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useInvestmentScope } from '@/hooks/useInvestmentScope'
import { HoldingDetail } from '@/components/accounts/HoldingDetail'
import { FreshnessInfo } from '@/components/investments/FreshnessInfo'
import { EmptyState } from '@/components/ui/EmptyState'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { PageBackdrop } from '@/components/ui/PageBackdrop'

/**
 * One holding's page, pushed from the Investments screen. It reads one account's investments when
 * the row tapped belonged to one (a picked account, or an account's card in the all-accounts list),
 * so a security held in several accounts shows only that account's shares and trades; with no
 * account it reads all of them, the security merged into one position.
 */
export default function HoldingScreen() {
  const { securityId, accountId } = useLocalSearchParams<{ securityId?: string; accountId?: string }>()
  const { portfolio, shownAccounts, holdings, investmentHistory } = useInvestmentScope(accountId || null)
  const { isMasked } = useAmountsMasked()
  const holding = securityId ? (holdings.find((h) => h.securityId === securityId) ?? null) : null
  // The institutions holding this position, for when they last synced it.
  const itemIds = useMemo(() => {
    const holders = shownAccounts.filter((a) =>
      portfolio.holdingsByAccount.get(a.account_id)?.some((h) => h.securityId === securityId),
    )
    return [...new Set(holders.map((a) => a.itemId))]
  }, [shownAccounts, portfolio.holdingsByAccount, securityId])
  // Its share of what's in view: the one account it was opened from, or everything.
  const portfolioShare = useMemo(() => {
    const total = holdings.reduce((sum, h) => sum + Math.max(0, h.institutionValue ?? 0), 0)
    return holding && total > 0 ? Math.max(0, holding.institutionValue ?? 0) / total : null
  }, [holdings, holding])

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }} edges={['top']}>
      <PageBackdrop />
      <View className="flex-row items-center gap-2 px-5 pb-2 pt-3">
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </Pressable>
        <Text className="font-display text-lg text-textPrimary" numberOfLines={1}>
          {holding ? (holding.ticker ?? holding.name ?? '') : ''}
        </Text>
      </View>
      {holding ? (
        <ScrollView contentInsetAdjustmentBehavior="automatic" className="px-5" contentContainerClassName="pb-10">
          <HoldingDetail
            holding={holding}
            inputs={investmentHistory.inputs}
            earliest={investmentHistory.priceEarliest}
            today={investmentHistory.today}
            isMasked={isMasked}
            trades={investmentHistory.trades}
            isSeveral={shownAccounts.length > 1}
            portfolioShare={portfolioShare}
            info={
              <FreshnessInfo
                itemIds={itemIds}
                pricedAsOf={holding.type === 'cash' ? null : holding.priceAsOf}
                priceLabel="Price"
              />
            }
          />
          <TabBarSpacer />
        </ScrollView>
      ) : (
        // Sold or unlinked since the row was tapped.
        <EmptyState message="This holding isn't in your accounts anymore." />
      )}
    </SafeAreaView>
  )
}
