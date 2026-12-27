import { and, asc, eq, exists, gt, lt, sql } from 'drizzle-orm'
import { db } from '../lib/db/client.js'
import { plaidItems, subscriptions } from '../lib/db/schema.js'
import type { ConnectionKind } from '../lib/subscriptions/limits.js'
import type { Plan } from '../lib/subscriptions/revenueCat.js'

export interface Subscription extends Plan {
  /** Connections made during the trial, unlinked ones included. */
  trialUsed: Record<ConnectionKind, number>
}

const FOREIGN_KEY_VIOLATION = '23503'

const TRIAL_COUNT = {
  bank: { column: subscriptions.trialBanksUsed, key: 'trialBanksUsed' },
  brokerage: { column: subscriptions.trialBrokeragesUsed, key: 'trialBrokeragesUsed' },
} as const

export const subscriptionRepository = {
  /** The user's subscription if it still gives access; null once it has run out or never existed. */
  async getActive(userId: string): Promise<Subscription | null> {
    const subscription = await subscriptionRepository.get(userId)
    return subscription && subscription.expiresAt > new Date() ? subscription : null
  },

  /** The user's subscription, running or ended. */
  async get(userId: string): Promise<Subscription | null> {
    const rows = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId))
    const row = rows[0]
    if (!row) return null
    return {
      period: row.period as Subscription['period'],
      expiresAt: row.expiresAt,
      willRenew: row.willRenew,
      trialUsed: { bank: row.trialBanksUsed, brokerage: row.trialBrokeragesUsed },
    }
  },

  /** Saves the plan, leaving the trial connections already used as they are. */
  async save(userId: string, plan: Plan): Promise<void> {
    const values = { period: plan.period, expiresAt: plan.expiresAt, willRenew: plan.willRenew, updatedAt: new Date() }
    try {
      await db
        .insert(subscriptions)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: subscriptions.userId, set: values })
    } catch (err) {
      // The account was deleted, but Apple goes on billing until its subscription is cancelled there.
      if ((err as { code?: string }).code !== FOREIGN_KEY_VIOLATION) throw err
    }
  },

  /** Ends a running plan. One that already ended keeps its date. */
  async endNow(userId: string): Promise<void> {
    const now = new Date()
    await db
      .update(subscriptions)
      .set({ expiresAt: now, willRenew: false, updatedAt: now })
      .where(and(eq(subscriptions.userId, userId), gt(subscriptions.expiresAt, now)))
  },

  /** Raises one user's used trial connections to another's, for a subscription that moved between them. */
  async carryTrialCounts(fromUserId: string, toUserId: string): Promise<void> {
    const from = await subscriptionRepository.get(fromUserId)
    if (!from) return
    await db
      .update(subscriptions)
      .set({
        trialBanksUsed: sql`greatest(${subscriptions.trialBanksUsed}, ${from.trialUsed.bank}::int)`,
        trialBrokeragesUsed: sql`greatest(${subscriptions.trialBrokeragesUsed}, ${from.trialUsed.brokerage}::int)`,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.userId, toUserId))
  },

  /** Users whose plan ended before `endedBefore` and who still have connections on ToFi's key. */
  async listEndedWithConnections(endedBefore: Date): Promise<string[]> {
    const rows = await db
      .select({ userId: subscriptions.userId })
      .from(subscriptions)
      .where(
        and(
          lt(subscriptions.expiresAt, endedBefore),
          exists(
            db
              .select({ id: plaidItems.id })
              .from(plaidItems)
              .where(and(eq(plaidItems.userId, subscriptions.userId), eq(plaidItems.usesTofiKey, true))),
          ),
        ),
      )
      .orderBy(asc(subscriptions.expiresAt))
    return rows.map((row) => row.userId)
  },

  /**
   * Counts one more trial connection, unless that would pass `limit`. Checked and counted in one
   * statement, so two banks finishing at the same moment can't both take the last place.
   */
  async claimTrialConnection(userId: string, kind: ConnectionKind, limit: number): Promise<boolean> {
    const { column, key } = TRIAL_COUNT[kind]
    const rows = await db
      .update(subscriptions)
      .set({ [key]: sql`${column} + 1`, updatedAt: new Date() })
      .where(and(eq(subscriptions.userId, userId), lt(column, limit)))
      .returning({ userId: subscriptions.userId })
    return rows.length > 0
  },

  /** Undoes a claim whose connection never got saved. Not for unlinking, which keeps the count. */
  async releaseTrialConnection(userId: string, kind: ConnectionKind): Promise<void> {
    const { column, key } = TRIAL_COUNT[kind]
    await db
      .update(subscriptions)
      .set({ [key]: sql`greatest(${column} - 1, 0)`, updatedAt: new Date() })
      .where(eq(subscriptions.userId, userId))
  },
}
