import type { PlaidApi } from 'plaid'
import { isFeatureEnabled, SUBSCRIPTION_MODEL_FLAG } from '../lib/featureFlags.js'
import { createPlaidClient } from '../lib/plaid/client.js'
import { tofiPlaidClient } from '../lib/plaid/tofiClient.js'
import { plaidCredentialRepository } from '../repositories/plaidCredentialRepository.js'
import { plaidItemRepository, type LinkedItem } from '../repositories/plaidItemRepository.js'
import { subscriptionRepository, type Subscription } from '../repositories/subscriptionRepository.js'
import { preconditionError } from '../trpc/errors.js'

async function ownClient(userId: string): Promise<PlaidApi | null> {
  const creds = await plaidCredentialRepository.getDecrypted(userId)
  return creds ? createPlaidClient(creds.clientId, creds.secret, creds.environment) : null
}

/** ToFi's key, for a user whose trial or subscription is running. */
async function subscribedAccess(userId: string): Promise<{ client: PlaidApi; subscription: Subscription } | null> {
  const client = tofiPlaidClient()
  if (!client) return null
  const subscription = await subscriptionRepository.getActive(userId)
  return subscription ? { client, subscription } : null
}

export type NewLinkAccess =
  | { usesTofiKey: false; client: PlaidApi }
  | { usesTofiKey: true; client: PlaidApi; subscription: Subscription }

const noKeyError = () =>
  preconditionError('No Plaid credentials saved for this user — connect a Plaid developer account first.')

/** A user with their own key always stays on it. */
async function accessForNew(userId: string): Promise<NewLinkAccess> {
  const own = await ownClient(userId)
  if (own) return { usesTofiKey: false, client: own }

  const subscribed = await subscribedAccess(userId)
  if (subscribed) return { usesTofiKey: true, ...subscribed }

  throw noKeyError()
}

/**
 * The one place that decides which Plaid key a call uses. A connection only works with the key that
 * made it, so existing ones go by what is recorded on them, and only a new one has a choice.
 *
 * The subscription-model flag decides only whether a connection on ToFi's key can be started.
 * Finishing, reading, repairing and removing one never ask it, so turning the flag off, or PostHog
 * being down, can't strand a connection that is being billed.
 */
export const plaidAccessService = {
  /**
   * The user's live connections, each with the client that can read it. Ones on ToFi's key are left
   * out once the subscription ends. Throws when the user has no way to use Plaid at all.
   */
  async linkedItems(userId: string): Promise<Array<LinkedItem & { client: PlaidApi }>> {
    const [own, subscribed] = await Promise.all([ownClient(userId), subscribedAccess(userId)])
    if (!own && !subscribed) throw preconditionError('No Plaid credentials saved for this user.')

    const items = await plaidItemRepository.listDecryptedTokens(userId)
    return items.flatMap((item) => {
      const client = item.usesTofiKey ? subscribed?.client : own
      return client ? [{ ...item, client }] : []
    })
  },

  /** For opening Link to make a connection. */
  async forNewLink(userId: string, email: string | null): Promise<NewLinkAccess> {
    const access = await accessForNew(userId)
    if (access.usesTofiKey && !(await isFeatureEnabled(SUBSCRIPTION_MODEL_FLAG, { userId, email }))) throw noKeyError()
    return access
  },

  /** For saving the connection Link just made. */
  forLinkExchange: accessForNew,

  /** For repairing or changing an existing connection. */
  async forItem(userId: string, item: { usesTofiKey: boolean }): Promise<PlaidApi> {
    const client = item.usesTofiKey ? (await subscribedAccess(userId))?.client : await ownClient(userId)
    if (client) return client
    throw item.usesTofiKey
      ? preconditionError('Your ToFi plan has ended. Subscribe to use this connection again.')
      : noKeyError()
  },

  /** For removing a connection, which must keep working after a subscription ends. */
  async forRemoval(userId: string, item: { usesTofiKey: boolean }): Promise<PlaidApi | null> {
    return item.usesTofiKey ? tofiPlaidClient() : ownClient(userId)
  },
}
