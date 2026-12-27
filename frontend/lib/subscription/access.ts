import type { inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from '@/types/backend'

export type SubscriptionOverview = inferRouterOutputs<AppRouter>['plan']['get']
export type Plan = NonNullable<SubscriptionOverview['plan']>
export type ConnectionKind = keyof SubscriptionOverview['connections']
export type ConnectionUsage = SubscriptionOverview['connections'][ConnectionKind]

/**
 * How this user connects banks: with their own Plaid keys, on ToFi's through a running plan, or not
 * until they start one. Everyone is on their own keys while the subscription-model flag is off.
 */
export type ConnectionAccess = 'own-keys' | 'plan' | 'none'

export function connectionAccess(isFlagOn: boolean, overview: SubscriptionOverview | undefined): ConnectionAccess {
  if (!isFlagOn || overview?.ownKeys) return 'own-keys'
  return overview?.plan?.active ? 'plan' : 'none'
}

const NOUNS: Record<ConnectionKind, [one: string, several: string]> = {
  bank: ['bank', 'banks'],
  brokerage: ['investment account', 'investment accounts'],
}

export function usageLabel(kind: ConnectionKind, { used, limit }: ConnectionUsage): string | null {
  return limit === null ? null : `${used} of ${limit} ${NOUNS[kind][limit === 1 ? 0 : 1]} used`
}

/** Why no more of this kind can be connected right now, or null when they can. */
export function lockedReason({ used, limit }: ConnectionUsage, plan: Pick<Plan, 'expiresAt' | 'willRenew'>): string | null {
  if (limit === null || used < limit) return null
  return plan.willRenew ? `More available when your plan starts ${planDate(plan.expiresAt)}` : 'More available on a paid plan'
}

/** What happens to a running plan, and when: "Ending in 3 days". */
export function planNextStep({ period, expiresAt, willRenew }: Pick<Plan, 'period' | 'expiresAt' | 'willRenew'>): string {
  // A renewal can be most of a year off, where a date says more than a count of days.
  if (willRenew && period !== 'trial') return `Renews on ${planDate(expiresAt)}`
  return `${willRenew ? 'Paid plan starts' : 'Ending'} ${daysAway(expiresAt)}`
}

/** "today" or "in 3 days", by the phone's own calendar rather than in blocks of 24 hours. */
function daysAway(iso: string | Date): string {
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  // Rounded, since a day the clocks change on isn't 24 hours long.
  const days = Math.round((midnight(new Date(iso)) - midnight(new Date())) / (24 * 60 * 60 * 1000))
  return days <= 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`
}

/** How long there is to subscribe again before a past plan's connections are gone. */
export function accountsBackBy(connectionsRemovedAt: string | Date): string {
  return `Get your accounts back by ${planDate(connectionsRemovedAt)}`
}

/** Whether Apple goes on charging for this plan unless it's cancelled there. */
export function keepsCharging(plan: Pick<Plan, 'active' | 'willRenew'> | null | undefined): boolean {
  return Boolean(plan?.active && plan.willRenew)
}

/** What unlinking a connection on ToFi's key costs. */
export function unlinkWarning(institution: string, plan: Pick<Plan, 'period' | 'active'> | null): string {
  return plan?.active && plan.period === 'trial'
    ? `You won’t get this connection back during your trial, and ${institution}’s accounts leave ToFi.`
    : `${institution}’s accounts leave ToFi. You’ll need to link it again to get them back.`
}

const HALF_YEAR_MS = 183 * 24 * 60 * 60 * 1000

/** "2 weeks" or "10 days". */
export function trialLength(days: number): string {
  const [count, unit] = days % 7 === 0 ? [days / 7, 'week'] : [days, 'day']
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

/** "January 10", with the year once it's far enough off to be mistaken for another one. */
export function planDate(iso: string | Date): string {
  const date = new Date(iso)
  const isFarOff = Math.abs(date.getTime() - Date.now()) > HALF_YEAR_MS
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(isFarOff ? { year: 'numeric' } : {}) })
}
