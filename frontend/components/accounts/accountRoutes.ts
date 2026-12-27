import { router } from 'expo-router'
import { setInvestmentAccountFilter } from '@/hooks/useInvestmentAccountFilter'

/** The built-in Cash row's id: it has no account behind it, only cash transactions added by hand. */
export const CASH_ROW_ID = 'cash'

/** Investments for one account, or for all of them with null. */
export function openInvestments(accountId: string | null) {
  setInvestmentAccountFilter(accountId)
  router.push('/(tabs)/accounts/investments')
}
