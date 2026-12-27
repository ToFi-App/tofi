import { z } from 'zod'
import { REMOVAL_GRACE_MS, TRIAL_LIMITS, type ConnectionKind } from '../lib/subscriptions/limits.js'
import { fetchPlan } from '../lib/subscriptions/revenueCat.js'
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

/**
 * When a plan ends or ended. RevenueCat gives no date for one cut short, and only the original end for
 * one that kept access past it while a payment was retried. Both ended when ToFi first heard so, and
 * keep that date however often it's asked, since removing the connections counts from it.
 */
function endOf(reported: Date | null, saved: Date | undefined): Date {
  const now = new Date()
  if (reported && reported > now) return reported
  const lastKnown = saved && saved < now ? saved : now
  if (!reported) return lastKnown
  return saved && lastKnown > reported ? lastKnown : reported
}

export const subscriptionService = {
  /** Brings the saved plan in line with RevenueCat, which is always asked rather than trusted from an event. */
  async refresh(userId: string): Promise<void> {
    const reported = await fetchPlan(userId)
    if (!reported) return subscriptionRepository.endNow(userId)

    const saved = await subscriptionRepository.get(userId)
    await subscriptionRepository.save(userId, {
      period: reported.period ?? saved?.period ?? 'trial',
      expiresAt: endOf(reported.expiresAt, saved?.expiresAt),
      willRenew: reported.willRenew,
    })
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
  async overview(userId: string): Promise<SubscriptionOverview> {
    const [subscription, live, credentials] = await Promise.all([
      subscriptionRepository.get(userId),
      plaidItemRepository.countOnTofiKeyByKind(userId),
      plaidCredentialRepository.getMasked(userId),
    ])
    const active = subscription !== null && subscription.expiresAt > new Date()
    const usage = (kind: ConnectionKind) =>
      subscription?.period === 'paid'
        ? { used: live[kind], limit: null }
        : { used: subscription?.trialUsed[kind] ?? 0, limit: TRIAL_LIMITS[kind] }

    return {
      ownKeys: credentials !== null,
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
