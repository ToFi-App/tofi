import { httpBatchLink, httpLink, splitLink, type HTTPHeaders, type TRPCLink } from '@trpc/client'
import type { AppRouter } from '@/types/backend'

/** Procedures outside `investments` and `plaidLink` that the server answers by calling a bank. */
const BANK_CALLS = new Set([
  'accounts.list',
  'accounts.removeInstitution',
  'transactions.sync',
  'plaidCredentials.save',
  'plaidCredentials.test',
  'account.delete',
])

interface NetworkOptions {
  url: string
  headers?: () => Promise<HTTPHeaders>
  fetch?: typeof fetch
}

/**
 * Sends calls to the server, keeping the ones that wait on a bank apart from the rest.
 *
 * Calls made together share one request, whose answer comes only when the slowest is done. A bank can
 * take seconds, and everything else is a quick database read, so in one batch the categories and
 * budgets would wait on the bank for nothing.
 */
export function networkLink(options: NetworkOptions): TRPCLink<AppRouter> {
  return splitLink({
    // One per account, so these still share a request: apart, they would eat into the rate limit.
    condition: (op) => op.path.startsWith('investments.'),
    true: httpBatchLink(options),
    false: splitLink({
      condition: (op) => BANK_CALLS.has(op.path) || op.path.startsWith('plaidLink.'),
      true: httpLink(options),
      false: httpBatchLink(options),
    }),
  })
}
