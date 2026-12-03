import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '../lib/db/client.js'
import { pushTokens } from '../lib/db/schema.js'

/**
 * The Expo push tokens the backend can send to, one per installed app.
 *
 * Goes through the backend's own connection rather than the RLS-scoped client, like
 * accountDeletionRepository: when a second account signs in on a phone, its token has to move off
 * the first account's row, and taking over another user's row is exactly what RLS forbids. The
 * user id always comes from the verified JWT (protectedProcedure), never from request input.
 */
export const pushTokenRepository = {
  /** Saves this phone's token for this user, taking it over if another account registered it. */
  async register(userId: string, token: string): Promise<void> {
    await db
      .insert(pushTokens)
      .values({ userId, token })
      .onConflictDoUpdate({ target: pushTokens.token, set: { userId, updatedAt: sql`now()` } })
  },

  /** Only the caller's own row: a token that has since moved to another account stays theirs. */
  async unregister(userId: string, token: string): Promise<void> {
    await db.delete(pushTokens).where(and(eq(pushTokens.token, token), eq(pushTokens.userId, userId)))
  },

  async listAll(): Promise<string[]> {
    const rows = await db.select({ token: pushTokens.token }).from(pushTokens)
    return rows.map((row) => row.token)
  },

  async listForUser(userId: string): Promise<string[]> {
    const rows = await db.select({ token: pushTokens.token }).from(pushTokens).where(eq(pushTokens.userId, userId))
    return rows.map((row) => row.token)
  },

  /** Drops tokens Expo reported as no longer reaching a phone (the app was deleted, say). */
  async deleteTokens(tokens: string[]): Promise<void> {
    if (tokens.length === 0) return
    await db.delete(pushTokens).where(inArray(pushTokens.token, tokens))
  },
}
