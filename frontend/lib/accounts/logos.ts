import type { RouterOutputs } from '@/types/domain'

/** What every read of `accounts.list` passes, so they all share one cached answer. */
export const ACCOUNTS_INPUT = { logosByItem: true }

/** Puts each bank's logo, which the server sends once per bank, back on all of its accounts. */
export function withInstitutionLogos<T extends RouterOutputs['accounts']['list']>(result: T): T {
  const logos: Record<string, string> | undefined = 'institutionLogos' in result ? result.institutionLogos : undefined
  if (!logos) return result
  return {
    ...result,
    accounts: result.accounts.map((account) => ({ ...account, institutionLogo: logos[account.itemId] ?? account.institutionLogo })),
  }
}
