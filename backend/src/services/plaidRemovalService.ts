import { plaidErrorOf } from '../lib/plaid/errors.js'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import { preconditionError } from '../trpc/errors.js'
import { plaidAccessService } from './plaidAccessService.js'

/** Plaid's ways of saying the connection no longer exists there. */
const ALREADY_GONE = new Set(['ITEM_NOT_FOUND', 'INVALID_ACCESS_TOKEN'])

export const plaidRemovalService = {
  /**
   * Revokes a connection at Plaid and forgets it here.
   *
   * On a user's own key the row goes even if Plaid refuses, so a rotated secret can't trap them with
   * a bank they can't remove. On ToFi's key it stays: the row holds the only token that can end the
   * billing, so losing it would leave ToFi paying for that connection for good.
   */
  async remove(userId: string, item: { itemId: string; accessToken: string; usesTofiKey: boolean }): Promise<void> {
    const client = await plaidAccessService.forRemoval(userId, item)
    try {
      if (client) await client.itemRemove({ access_token: item.accessToken })
      else if (item.usesTofiKey) throw new Error("ToFi's Plaid key is not configured")
    } catch (err) {
      if (item.usesTofiKey && !ALREADY_GONE.has(plaidErrorOf(err).errorCode ?? '')) {
        throw preconditionError("Couldn't disconnect this institution right now. Please try again.")
      }
    }
    await plaidItemRepository.delete(userId, item.itemId)
  },
}
