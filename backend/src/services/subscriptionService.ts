import { z } from 'zod'
import { REMOVAL_GRACE_MS, TRIAL_LIMITS, type ConnectionKind } from '../lib/subscriptions/limits.js'
import { fetchPlan } from '../lib/subscriptions/revenueCat.js'
import { byokEmailRepository } from '../repositories/byokEmailRepository.js'
import { plaidCredentialRepository } from '../repositories/plaidCredentialRepository.js'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import { subscriptionRepository } from '../repositories/subscriptionRepository.js'

/** The parts of a RevenueCat webhook event that say whose plan changed. */
export const revenueCatEventSchema = z.object({
  type: z.string(),
  app_user_id: z.string().nullish(),
  original_app_user_id: z.string().nullish(),
  aliases: z.array(z.string()).nullish(),
  transferred_from: z.array(z.string()).nullish(),
  transferred_to: z.array(z.string()).nullish(),
})
export type RevenueCatEvent = z.infer<typeof revenueCatEventSchema>

/** RevenueCat also uses ids of its own, for purchases made before anyone signed in. */
const toUserIds = (ids: Array<string | null | undefined>) => [
  ...new Set(ids.filter((id): id is string => z.string().uuid().safeParse(id).success)),
]

export interface SubscriptionOverview {
  /** Has their own Plaid key saved, which needs no plan. */
  ownKeys: boolean
  /** On the list of people who may add one. */
  canAddOwnKeys: boolean
  plan: {
    period: 'trial' | 'paid'
    active: boolean
    expiresAt: string
    willRenew: boolean
    /** When the connections of an ended plan are removed; null while it runs or with none left. */
    connectionsRemovedAt: string | null
  } | null
  /** `limit` is null when there is none to show. */
  connections: Record<ConnectionKind, { used: number; limit: number | null }>
}

export const subscriptionService = {
  /** Brings the saved plan in line with RevenueCat, which is always asked rather than trusted from an event. */
  async refresh(userId: string): Promise<void> {
    const plan = await fetchPlan(userId)
    if (plan) await subscriptionRepository.save(userId, plan)
    else await subscriptionRepository.endNow(userId)
  },

  async handleEvent(event: RevenueCatEvent): Promise<void> {
    const from = toUserIds(event.transferred_from ?? [])
    const to = toUserIds(event.transferred_to ?? [])
    const users = toUserIds([event.app_user_id, event.original_app_user_id, ...(event.aliases ?? []), ...from, ...to])
    for (const userId of users) await subscriptionService.refresh(userId)

    // The same trial restored into a second ToFi account must not come with a fresh set of connections.
    for (const oldUser of from) for (const newUser of to) await subscriptionRepository.carryTrialCounts(oldUser, newUser)
  },

  /** Everything the app needs to know about how this user connects banks. */
  async overview(userId: string, email: string | null): Promise<SubscriptionOverview> {
    const [subscription, live, credentials, canAddOwnKeys] = await Promise.all([
      subscriptionRepository.get(userId),
      plaidItemRepository.countOnTofiKeyByKind(userId),
      plaidCredentialRepository.getMasked(userId),
      byokEmailRepository.isAllowed(email),
    ])
    const active = subscription !== null && subscription.expiresAt > new Date()
    const usage = (kind: ConnectionKind) =>
      subscription?.period === 'paid'
        ? { used: live[kind], limit: null }
        : { used: subscription?.trialUsed[kind] ?? 0, limit: TRIAL_LIMITS[kind] }

    return {
      ownKeys: credentials !== null,
      canAddOwnKeys,
      plan: subscription && {
        period: subscription.period,
        active,
        expiresAt: subscription.expiresAt.toISOString(),
        willRenew: subscription.willRenew,
        connectionsRemovedAt:
          !active && live.bank + live.brokerage > 0
            ? new Date(subscription.expiresAt.getTime() + REMOVAL_GRACE_MS).toISOString()
            : null,
      },
      connections: { bank: usage('bank'), brokerage: usage('brokerage') },
    }
  },
}
