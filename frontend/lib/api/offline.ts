/** Signed in, but the sign-in couldn't be refreshed for want of a connection, so nothing was sent. */
export class OfflineError extends Error {
  constructor() {
    super("Can't connect. Check your connection and try again.")
    this.name = 'OfflineError'
  }
}

/**
 * Whether a request failed because it never reached the server. `fetch` fails with a TypeError when
 * there is no connection; tRPC wraps that and keeps the original as the cause. A server that answers
 * with an error, or with something unreadable, is a different problem and shouldn't be called offline.
 */
export function isOffline(error: unknown): boolean {
  const cause = (error as { cause?: unknown } | null)?.cause ?? error
  return cause instanceof OfflineError || cause instanceof TypeError
}
