import { z } from 'zod'
import { protectedProcedure, router } from '../trpc/trpc.js'
import { plaidCredentialRepository } from '../repositories/plaidCredentialRepository.js'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import { createPlaidClient } from '../lib/plaid/client.js'
import { investmentRepository } from '../repositories/investmentRepository.js'
import { investmentTransactionService } from '../services/investmentTransactionService.js'
import { notFoundError, preconditionError } from '../trpc/errors.js'
import { AlpacaRateLimitError, alpacaClientFromEnv } from '../lib/alpaca/client.js'
import { TRPCError } from '@trpc/server'
import { reportEmptyHoldings } from '../lib/observability/emptyHoldingsDiagnostic.js'
import { DataProfile } from '../lib/observability/dataProfile.js'
import { reportDataProfile } from '../lib/observability/accountDataProfile.js'
import { resolveActivitySecurities, resolveHoldingTickers } from '../services/tickerResolutionService.js'

/** YYYY-MM-DD, the only date format Plaid's investments endpoints accept. */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')

/**
 * What Alpaca accepts as an equity symbol ("AAPL", "BRK.B"). Checked here because one malformed
 * symbol — Plaid's "CUR:USD" cash line, say — fails Alpaca's whole multi-symbol request.
 */
const alpacaSymbol = z.string().regex(/^[A-Z][A-Z0-9.]{0,9}$/, 'Not an Alpaca equity symbol')

async function loadPlaidAccess(userId: string) {
  const creds = await plaidCredentialRepository.getDecrypted(userId)
  if (!creds) throw preconditionError('No Plaid credentials saved for this user.')
  const client = createPlaidClient(creds.clientId, creds.secret, creds.environment)
  return { client, items: await plaidItemRepository.listDecryptedTokens(userId) }
}

/**
 * Lookups in progress, by user. The app asks for holdings and activity once per account, batched into
 * one request, and each call used to read the same credentials and items again. Calls that overlap
 * share one read; it is dropped the moment it settles, so no decrypted token is kept and a bank linked
 * or disconnected since is always seen.
 */
const plaidAccessInFlight = new Map<string, ReturnType<typeof loadPlaidAccess>>()

function plaidAccess(userId: string) {
  const existing = plaidAccessInFlight.get(userId)
  if (existing) return existing
  const loading = loadPlaidAccess(userId).finally(() => plaidAccessInFlight.delete(userId))
  plaidAccessInFlight.set(userId, loading)
  return loading
}

/** The user's Plaid client and one of their items' tokens; rejects an item that isn't theirs. */
async function resolveItem(userId: string, itemId: string) {
  const { client, items } = await plaidAccess(userId)
  const item = items.find((i) => i.itemId === itemId)
  if (!item) throw notFoundError('This account is not linked to your profile.')

  return { client, accessToken: item.accessToken, institutionName: item.institutionName }
}

export const investmentsRouter = router({
  // Holdings for one investment account. Fetched on demand when the account's detail sheet
  // opens (not with accounts.list): holdings calls are per-item and comparatively slow, and
  // most sessions never open an investment account.
  holdings: protectedProcedure
    .input(z.object({ itemId: z.string().min(1), accountId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const { client, accessToken, institutionName } = await resolveItem(ctx.userId, input.itemId)
      const profile = new DataProfile('investments.holdings')
      const holdings = await investmentRepository.getHoldings(client, accessToken, input.accountId, profile)
      // Once a day per account (see accountDataProfile); shapes and counts only.
      await reportDataProfile({
        userId: ctx.userId,
        itemId: input.itemId,
        institutionName,
        profile,
        variant: 'account',
        accountId: input.accountId,
        plaid: { client, accessToken },
      })
      // TEMPORARY: see emptyHoldingsDiagnostic. Awaited because the serverless invocation can
      // freeze once the response is sent; it only runs on an empty result and sendToAxiom is
      // bounded, so healthy accounts pay nothing.
      if (holdings.length === 0) {
        await reportEmptyHoldings({ client, accessToken, userId: ctx.userId, itemId: input.itemId, accountId: input.accountId })
        return holdings
      }
      // Plaid's catalog can keep a ticker the market has since moved (ACIC for Archer's ACHR).
      // Corrected here, once, so the label, live price and charts all read the same symbol.
      let alpaca
      try {
        alpaca = alpacaClientFromEnv()
      } catch {
        return holdings
      }
      return resolveHoldingTickers(holdings, alpaca)
    }),

  // When Plaid last synced the item's investments from the institution — how current the share
  // counts are. Item-wide: Plaid refreshes every account at an institution together.
  syncedAt: protectedProcedure
    .input(z.object({ itemId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const { client, accessToken } = await resolveItem(ctx.userId, input.itemId)
      return investmentRepository.getInvestmentsSyncedAt(client, accessToken)
    }),

  // One account's FULL activity, trades included, for rebuilding its past positions. Fetched with
  // holdings when the detail sheet opens. Never merged into transactions above: those rows feed
  // transfer pairing and spend totals, where a trade would read as spending.
  activity: protectedProcedure
    .input(z.object({ itemId: z.string().min(1), accountId: z.string().min(1), startDate: isoDate, endDate: isoDate }))
    .query(async ({ ctx, input }) => {
      const { client, accessToken, institutionName } = await resolveItem(ctx.userId, input.itemId)
      const profile = new DataProfile('investments.activity')
      const activity = await investmentRepository.getAccountActivity(
        client,
        accessToken,
        input.accountId,
        input.startDate,
        input.endDate,
        profile,
      )
      // Once a day per account (see accountDataProfile): what the history rebuild is given.
      await reportDataProfile({
        userId: ctx.userId,
        itemId: input.itemId,
        institutionName,
        profile,
        variant: 'account',
        accountId: input.accountId,
        plaid: { client, accessToken },
      })
      // The same stale-ticker correction as holdings, for the stocks sold since: these price the
      // account's past value. See resolveActivitySecurities.
      let alpaca
      try {
        alpaca = alpacaClientFromEnv()
      } catch {
        return activity
      }
      return {
        ...activity,
        securities: await resolveActivitySecurities(activity.securities, activity.transactions, alpaca),
      }
    }),

  // Item-wide, unlike holdings above: these rows feed transfer pairing across ALL accounts,
  // so the client needs every item's activity on every sync, not one account's on sheet open.
  transactions: protectedProcedure
    .input(z.object({ startDate: isoDate, endDate: isoDate }))
    .query(({ ctx, input }) => investmentTransactionService.fetch(ctx.userId, input.startDate, input.endDate)),

  // Raw daily closes plus the splits needed to adjust them, relayed from Alpaca and never stored
  // here — the device caches settled months forever (see useInvestmentPriceHistory). Splits run
  // from `splitsSince` through today rather than over the bars' range: the client multiplies
  // closes from months it already holds by today's share count, which is post every split since.
  priceHistory: protectedProcedure
    .input(
      z.object({
        symbols: z.array(alpacaSymbol).min(1).max(100),
        startDate: isoDate,
        endDate: isoDate,
        splitsSince: isoDate.optional(),
      }),
    )
    .query(async ({ input }) => {
      const alpaca = alpacaClientFromEnv()
      const today = new Date().toISOString().slice(0, 10)
      try {
        const [closes, splits] = await Promise.all([
          alpaca.getDailyCloses(input.symbols, input.startDate, input.endDate),
          alpaca.getSplits(input.symbols, input.splitsSince ?? input.startDate, today),
        ])
        return { closes, splits }
      } catch (err) {
        throw asTrpcRateLimit(err)
      }
    }),

  // Each symbol's latest trade, relayed from Alpaca and never stored. The client multiplies these by
  // Plaid's share counts when they're newer than the institution's own price (see livePricing).
  latestPrices: protectedProcedure
    .input(z.object({ symbols: z.array(alpacaSymbol).min(1).max(100) }))
    .query(async ({ input }) => {
      try {
        return await alpacaClientFromEnv().getLatestPrices(input.symbols)
      } catch (err) {
        throw asTrpcRateLimit(err)
      }
    }),
})

/** An exhausted Alpaca quota as TOO_MANY_REQUESTS, keeping the wait for the error formatter. */
function asTrpcRateLimit(err: unknown): unknown {
  if (!(err instanceof AlpacaRateLimitError)) return err
  return new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'Market data is busy. Retrying shortly.', cause: err })
}
