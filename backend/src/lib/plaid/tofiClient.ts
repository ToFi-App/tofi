import type { PlaidApi } from 'plaid'
import { createPlaidClient } from './client.js'

/**
 * Plaid on ToFi's own key, or null where it isn't configured.
 *
 * Only the production deployment talks to real banks. A laptop or a Vercel preview always gets
 * Plaid's sandbox, whatever secret it was given, so testing can't create a connection ToFi pays for.
 */
export function tofiPlaidClient(): PlaidApi | null {
  const clientId = process.env.TOFI_PLAID_CLIENT_ID
  const secret = process.env.TOFI_PLAID_SECRET
  if (!clientId || !secret) return null
  return createPlaidClient(clientId, secret, process.env.VERCEL_ENV === 'production' ? 'production' : 'sandbox')
}
