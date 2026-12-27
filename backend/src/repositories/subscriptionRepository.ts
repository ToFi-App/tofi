import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { db } from '../lib/db/client.js'
import { subscriptions } from '../lib/db/schema.js'
import type { ConnectionKind } from '../lib/subscriptions/limits.js'

export interface Subscription {
  period: 'trial' | 'paid'
  expiresAt: Date
  willRenew: boolean
  /** Connections made during the trial, unlinked ones included. */
  trialUsed: Record<ConnectionKind, number>
}

const TRIAL_COUNT = {
  bank: { column: subscriptions.trialBanksUsed, key: 'trialBanksUsed' },
  brokerage: { column: subscriptions.trialBrokeragesUsed, key: 'trialBrokeragesUsed' },
} as const

export const subscriptionRepository = {
  /** The user's subscription if it still gives access; null once it has run out or never existed. */
  async getActive(userId: string): Promise<Subscription | null> {
    const rows = await db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), gt(subscriptions.expiresAt, new Date())))
    const row = rows[0]
    if (!row) return null
    return {
      period: row.period as Subscription['period'],
      expiresAt: row.expiresAt,
      willRenew: row.willRenew,
      trialUsed: { bank: row.trialBanksUsed, brokerage: row.trialBrokeragesUsed },
    }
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
