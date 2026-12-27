import type { PlaidApi } from 'plaid'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import type { ConnectionKind } from '../lib/subscriptions/limits.js'
import { notFoundError } from '../trpc/errors.js'
import { connectionLimitService } from './connectionLimitService.js'
import { plaidAccessService, type NewLinkAccess } from './plaidAccessService.js'
import { plaidRemovalService } from './plaidRemovalService.js'

// Shared by both modes. `products`/`optional_products` are deliberately absent: they belong to
// item creation only, and sending them in update mode changes the request's meaning.
function baseLinkTokenRequest(userId: string) {
  return {
    user: { client_user_id: userId },
    client_name: 'ToFi',
    country_codes: ['US'],
    language: 'en',
  }
}

// How much history Plaid ingests for an item, decided once at link time — /transactions/sync has no
// per-request date range, so without this the default 90 days is all an item would ever have. 730 is
// Plaid's maximum. This is genuinely one-shot: Plaid documents that the value "cannot be updated if
// Transactions has already been added to the Item", and the only way to deepen an existing item is
// /item/remove plus a fresh link — which spends another Item. So an item linked shallow stays shallow
// unless it is worth a connection.
const FULL_HISTORY = { transactions: { days_requested: 730 } }

/** On ToFi's key each connection asks for the one product it is for, since each one is billed. */
const TOFI_KEY_PRODUCTS = {
  bank: { products: ['transactions'], ...FULL_HISTORY },
  brokerage: { products: ['investments'] },
}

export const plaidLinkService = {
  /** `kind` matters on ToFi's key only; a user's own key links both at once. */
  async createLinkToken(
    userId: string,
    email: string | null,
    kind: ConnectionKind = 'bank',
  ): Promise<{ linkToken: string }> {
    const access = await plaidAccessService.forNewLink(userId, email)
    if (access.usesTofiKey) {
      // Before Link opens, so nobody signs in to their bank only to be turned away.
      await connectionLimitService.assertRoom(userId, access.subscription, kind)
      const response = await access.client.linkTokenCreate({
        ...baseLinkTokenRequest(userId),
        ...TOFI_KEY_PRODUCTS[kind],
      } as never)
      return { linkToken: response.data.link_token }
    }

    const response = await access.client.linkTokenCreate({
      ...baseLinkTokenRequest(userId),
      products: ['transactions'],
      // optional_products activates investments (holdings) where the institution supports
      // it WITHOUT narrowing the institution search the way listing it in `products` would.
      // Items linked before this consent exists return ADDITIONAL_CONSENT_REQUIRED on
      // holdings calls until relinked.
      optional_products: ['investments'],
      ...FULL_HISTORY,
    } as never)
    return { linkToken: response.data.link_token }
  },

  /**
   * A link token for an item that already exists — Plaid calls this update mode. Because the
   * request carries the existing access token, finishing this Link session re-authenticates the
   * SAME Item: no public token needs exchanging and no new Item is created. That distinction is
   * the whole point, since Plaid trial plans cap Items created for all time and /item/remove
   * never refunds one.
   *
   * Covers two cases with one call:
   *  - re-auth after ITEM_LOGIN_REQUIRED (no options)
   *  - changing which accounts are shared (accountSelection)
   *
   * Deliberately NOT sent here: transactions.days_requested. Plaid fixes an Item's history depth
   * when Transactions is first added and documents that it cannot be updated afterwards — the
   * only way to deepen an existing item is to remove it and link again, which is the exact cost
   * this function exists to avoid. Sending it would be a no-op that reads like a feature.
   */
  async createUpdateLinkToken(
    userId: string,
    itemId: string,
    options: { accountSelection?: boolean } = {},
  ): Promise<{ linkToken: string }> {
    // Disconnected items are reachable here on purpose: reconnecting one opens update mode.
    const item = await plaidItemRepository.getDecryptedToken(userId, itemId)
    if (!item) {
      throw notFoundError('No connection found for this institution.')
    }

    const client = await plaidAccessService.forItem(userId, item)
    const response = await client.linkTokenCreate({
      ...baseLinkTokenRequest(userId),
      access_token: item.accessToken,
      ...(options.accountSelection ? { update: { account_selection_enabled: true } } : {}),
    } as never)
    return { linkToken: response.data.link_token }
  },

  async exchangeToken(userId: string, publicToken: string): Promise<{ institutionId: string; institutionName: string }> {
    const access = await plaidAccessService.forLinkExchange(userId)
    const exchange = await access.client.itemPublicTokenExchange({ public_token: publicToken } as never)
    const linked = { accessToken: exchange.data.access_token as string, itemId: exchange.data.item_id as string }
    if (!access.usesTofiKey) return saveConnection(userId, access, linked)

    try {
      return await saveConnection(userId, access, linked)
    } catch (err) {
      // The connection already exists at Plaid and is on ToFi's bill, and nothing here will ever
      // point at it again.
      await access.client.itemRemove({ access_token: linked.accessToken }).catch(() => {})
      throw err
    }
  },
}

/** Stores a connection Link just made, replacing any the user already had for the same thing. */
async function saveConnection(
  userId: string,
  access: NewLinkAccess,
  { accessToken, itemId }: { accessToken: string; itemId: string },
): Promise<{ institutionId: string; institutionName: string }> {
  const itemResponse = await access.client.itemGet({ access_token: accessToken } as never)
  const institutionId = itemResponse.data.item.institution_id as string
  const { institutionName, institutionLogo } = await fetchInstitution(access.client, institutionId)

  // Read from Plaid rather than passed in by the app, so a brokerage can't be counted as a bank.
  const tofiKind: ConnectionKind | undefined = !access.usesTofiKey
    ? undefined
    : itemResponse.data.item.products?.includes('transactions' as never)
      ? 'bank'
      : 'brokerage'

  const release = access.usesTofiKey
    ? await connectionLimitService.claim(userId, access.subscription, tofiKind!)
    : null
  try {
    // Relinking an institution is a CLEAN SLATE: the new connection replaces every
    // existing one for this institution. Accounts re-selected in Link carry on (their
    // history re-syncs in full under fresh ids, and transfer links re-detect
    // automatically); accounts NOT re-selected genuinely disappear and stop syncing.
    // This is also how a single account is disconnected: relink without it. No
    // duplicates are possible because only the newest connection survives.
    //
    // On ToFi's key an institution can have both a bank and a brokerage connection, and linking one
    // leaves the other alone.
    const existingItems = (await plaidItemRepository.listDecryptedTokens(userId)).filter(
      (item) =>
        item.institutionId === institutionId &&
        item.usesTofiKey === access.usesTofiKey &&
        item.kind === (tofiKind ?? null),
    )
    for (const existing of existingItems) {
      await plaidRemovalService.remove(userId, existing)
    }

    await plaidItemRepository.create({
      userId,
      institutionId,
      institutionName,
      accessToken,
      itemId,
      institutionLogo,
      ...(tofiKind ? { tofiKind } : {}),
    })
  } catch (err) {
    await release?.()
    throw err
  }

  return { institutionId, institutionName }
}

// include_optional_metadata carries the institution's logo (base64 PNG). Stored at link
// time so account/transaction rows can badge the bank without a Plaid call per render;
// Plaid has no logo for some institutions, recorded as '' (fetched-none) vs null (never
// fetched) so the accounts.list lazy backfill knows not to retry.
async function fetchInstitution(client: PlaidApi, institutionId: string) {
  const response = await client.institutionsGetById({
    institution_id: institutionId,
    country_codes: ['US'],
    options: { include_optional_metadata: true },
  } as never)
  return {
    institutionName: response.data.institution.name as string,
    institutionLogo: (response.data.institution.logo as string | null) ?? '',
  }
}
