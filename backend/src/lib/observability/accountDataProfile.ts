import type { PlaidApi } from 'plaid'
import { runAfterResponse } from './afterResponse.js'
import type { DataProfile } from './dataProfile.js'
import { accountRef, token } from './dataProfile.js'
import { baseEvent, emit, type ItemContext } from './itemEvent.js'

/**
 * Sends DataProfile summaries — `account-data-profile` — and, alongside an item's first one each
 * day, `plaid-item-status`: what Plaid itself says about the item (products, consent, last
 * successful refresh, error). Together they answer the first question about any missing account
 * data: did Plaid never have it, or did we lose it?
 *
 * Sent for healthy items too — that is the point: the bug nobody has imagined yet is in the same
 * profile as the ones already fixed. Volume is held down instead by sending each (item, source,
 * variant) at most once per UTC day. The record of what was sent lives in this instance's memory,
 * so a serverless cold start can send a second copy the same day; duplicates are harmless, and
 * avoiding them isn't worth a table.
 *
 * Example queries (Axiom APL):
 *   ['dataset'] | where diagnostic == 'account-data-profile' and institutionName == 'Some Brokerage'
 *   ['dataset'] | where diagnostic == 'account-data-profile' | mv-expand accounts
 *               | where toint(accounts.received) > 0 and toint(accounts.kept) == 0
 * accountRef(accountId) in dataProfile.ts gives the hashed `account` for one account id.
 */

export type ProfileSource = 'transactions.sync' | 'investments.transactions' | 'investments.activity' | 'investments.holdings'

const sent = new Map<string, string>()

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

/** True the first time a key is seen on a UTC day; marks it sent. */
function firstToday(key: string): boolean {
  const day = today()
  if (sent.get(key) === day) return false
  // A new day: drop yesterday's marks so the map stays as small as one day's items.
  for (const [k, d] of sent) if (d !== day) sent.delete(k)
  sent.set(key, day)
  return true
}

export function resetProfileDedupeForTests(): void {
  sent.clear()
}

function hoursAgo(iso: string | null | undefined): number | null {
  if (!iso) return null
  const ms = Date.now() - Date.parse(iso)
  return Number.isFinite(ms) ? Math.round(ms / 3_600_000) : null
}

function tokens(list: readonly string[] | null | undefined): string[] {
  return (list ?? []).map((p) => token(p)).sort()
}

async function reportItemStatus(item: ItemContext, client: PlaidApi, accessToken: string): Promise<void> {
  try {
    const response = await client.itemGet({ access_token: accessToken })
    const it = response.data.item
    const status = response.data.status
    await emit([
      {
        ...baseEvent('plaid-item-status', 'plaid item status', item, 'info'),
        products: tokens(it.products),
        billedProducts: tokens(it.billed_products),
        consentedProducts: tokens(it.consented_products),
        availableProducts: tokens(it.available_products),
        itemErrorCode: it.error?.error_code ?? 'none',
        updateType: token(it.update_type),
        consentExpiresInHours: it.consent_expiration_time ? -(hoursAgo(it.consent_expiration_time) ?? 0) : null,
        transactionsLastSuccessHoursAgo: hoursAgo(status?.transactions?.last_successful_update),
        transactionsLastFailureHoursAgo: hoursAgo(status?.transactions?.last_failed_update),
        investmentsLastSuccessHoursAgo: hoursAgo(status?.investments?.last_successful_update),
        investmentsLastFailureHoursAgo: hoursAgo(status?.investments?.last_failed_update),
      },
    ])
  } catch {
    // A failed status lookup is not worth an event of its own; the profile still went out.
  }
}

/**
 * Sends one profile unless this (item, source, variant) already sent one today. `variant` keeps
 * fetches that answer different questions apart — a 24-month backfill from a 30-day overlap, an
 * initial sync from an incremental one. `accountId` scopes a per-account fetch (one account's
 * activity or holdings) so each account gets its own daily profile. Pass `plaid` to also send the
 * item's status once a day. Never throws, and never delays the response.
 */
export async function reportDataProfile(
  input: ItemContext & {
    profile: DataProfile
    variant: string
    accountId?: string
    plaid?: { client: PlaidApi; accessToken: string }
  },
): Promise<void> {
  try {
    const { profile, variant, plaid } = input
    const item: ItemContext = { userId: input.userId, itemId: input.itemId, institutionName: input.institutionName }
    const account = input.accountId ? accountRef(input.accountId) : undefined
    if (firstToday(`${item.itemId}|${profile.source}|${token(variant)}|${account ?? 'item'}`)) {
      const summary = profile.summary()
      await emit([
        {
          ...baseEvent('account-data-profile', `${summary.source} profile`, item, 'info'),
          source: summary.source,
          variant: token(variant),
          ...(account ? { account } : {}),
          context: summary.context,
          accountCount: summary.accounts.length + summary.accountsOmitted,
          accountsOmitted: summary.accountsOmitted,
          accounts: summary.accounts,
        },
      ])
    }
    if (plaid && firstToday(`${item.itemId}|item-status`)) {
      await runAfterResponse(reportItemStatus(item, plaid.client, plaid.accessToken))
    }
  } catch {
    // Diagnostics must never fail the request they ride on.
  }
}
